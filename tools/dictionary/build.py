#!/usr/bin/env python3
"""Builds the offline dictionary in dict/ from Wiktionary.

  python3 -I tools/dictionary/build.py es.jsonl.gz freq.json

es.jsonl.gz: the Spanish entries of the English Wiktionary, from
             https://kaikki.org/dictionary/Spanish/ (JSONL, one entry per line)
freq.json:   words by how common they are, from the npm package @langle/es

Meanings come from Wiktionary as they are. The only text written for this app is
main-meanings.json: the checked short meaning shown first for everyday words, plus
fixed phrases and "se" verbs that have no Wiktionary page of their own.
"""
import collections, gzip, hashlib, json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'dict')
SKIP_POS = {'character', 'symbol', 'punct', 'interfix', 'infix'}
POS = {'adj': 'adjective', 'adv': 'adverb', 'intj': 'expression', 'pron': 'pronoun', 'prep': 'preposition', 'num': 'number',
       'conj': 'linking word', 'det': 'determiner', 'name': 'name', 'prep_phrase': 'phrase', 'adv_phrase': 'phrase', 'contraction': 'short form'}
# Grammar words a beginner does not need. Everything else in the label is kept.
JARGON = {'transitive', 'intransitive', 'ditransitive', 'ambitransitive', 'copulative', 'countable', 'uncountable', 'relational', 'idiomatic',
          'by extension', 'also', 'personal', 'usually', 'often', 'transitive or intransitive', 'transitive or reflexive', 'postpositive', 'attributive', 'numeral'}
PLAIN = {'reflexive': 'with se', 'pronominal': 'with se', 'colloquial': 'informal', 'figurative': 'figurative', 'figuratively': 'figurative',
         'derogatory': 'insulting', 'archaic': 'old-fashioned', 'dated': 'old-fashioned', 'obsolete': 'no longer used', 'vulgar': 'vulgar',
         'soccer': 'football', 'pathology': 'medicine'}
REGION = re.compile(r'Mexico|Salvador|Chile|Latin America|Honduras|Venezuela|Colombia|Peru|Nicaragua|Rioplatense|Guatemala|Bolivia|Argentina|Cuba|'
                    r'Dominican|Ecuador|Costa Rica|Puerto Rico|Paraguay|Panama|Central America|Philippines|South America|Uruguay|Southern Cone|Caribbean|'
                    r'Andes|Louisiana|Lunfardo|Belize|Equatorial|New York|California|Texas|Canary|Andalusia|Aragon|Asturias|Basque|Cantabria|Melilla|'
                    r'Salamanca|León|Galicia|Navarre|Seville|Murcia|Tenerife|Valencia|Extremadura|\bUS\b|United States|regional|dialectal|vesre')
OLD = re.compile(r'obsolete|archaic|dated|rare|uncommon|historical|nonstandard|proscribed|misspelling|disused|heraldry|slang|poetic|literary')
MAX_EXAMPLE = 120


def bare(s):
    """Same as bare() in main.js: lower case, no accents (ñ stays), no punctuation."""
    s = unicodedata.normalize('NFD', s.lower())
    s = re.sub('[\u0300-\u0302\u0304-\u036f]', '', s)          # every mark except the one of ñ
    s = re.sub('(?<!n)\u0303', '', s)
    s = unicodedata.normalize('NFC', s)
    return re.sub(r'\s+', ' ', re.sub(r"[^\w\s]|_", ' ', s)).strip()


def split_label(raw, gloss):
    at = raw.find(gloss)
    if at < 0:
        return '', gloss
    before, after = raw[:at].strip(), raw[at + len(gloss):].rstrip(' :')
    label = before[1:-1] if before.startswith('(') and before.endswith(')') else ''
    return label, gloss + after


def clean_label(label):
    out = []
    for part in re.split(r', (?![^(]*\))', label):
        part = part.strip()
        if part and part not in JARGON:
            part = PLAIN.get(part, part)
            if part not in out:
                out.append(part)
    return ', '.join(out)


def tidy(s):
    s = re.sub(r'\s*\[(?:with|along with|\+)[^\]]*(?:dative|accusative|indicative|subjunctive|along with)[^\]]*\]', '', s)  # grammar notes, not meaning
    return re.sub(r'\s+', ' ', s).strip()


def example(sense):
    for x in sorted(sense.get('examples', []), key=lambda x: bool(x.get('ref'))):
        es, en = tidy(x.get('text', '')), tidy(x.get('translation') or x.get('english') or '')
        if es and en and len(es) <= MAX_EXAMPLE and len(en) <= MAX_EXAMPLE + 20:
            return [es, en]
    return []


WHO = {('first', 's'): 'yo', ('second', 's'): 'tú', ('third', 's'): 'él, ella, usted', ('first/third', 's'): 'yo or él, ella, usted',
       ('first', 'p'): 'nosotros', ('second', 'p'): 'vosotros', ('third', 'p'): 'ellos, ellas, ustedes'}
TENSE = [('present/preterite indicative', 'present, or past (finished action)'), ('present indicative', 'present'), ('preterite', 'past (finished action)'),
         ('imperfect indicative', 'past (“was doing”, “used to”)'), ('imperfect subjunctive', 'past subjunctive'), ('present subjunctive', 'present subjunctive'),
         ('future indicative', 'future (“will”)'), ('conditional', 'conditional (“would”)'), ('imperative', 'command')]


def form_label(gloss):
    """Turns "third-person singular preterite indicative" into plain words. None = leave the form out."""
    if 'future subjunctive' in gloss:
        return None                                            # not used in today's Spanish
    two = re.search(r'combined with indirect object ([a-z/]+) and direct object ([a-z]+)', gloss)
    m = re.search(r'combined with ([a-záéíóúñ]+)', gloss)
    if m and not two and m[1] in ('indirect', 'direct'):
        return None
    plus = f' + {"se" if two[1].startswith("le") else two[1]} + {two[2]}' if two else f' + {m[1]}' if m else ''
    if re.search(r'\binfinitive\b', gloss):
        return 'basic form' + plus
    if 'gerund' in gloss:
        return '-ing form' + plus
    if 'past participle' in gloss and 'of' in gloss:
        return 'past participle (“done” form)'
    p = re.search(r'(first/third|first|second|third)-person', gloss)
    n = 'p' if 'plural' in gloss else 's'
    t = next((v for k, v in TENSE if k in gloss), None)
    if p and t:
        who = 'vos (Latin America)' if 'voseo' in gloss else WHO.get((p[1], n))
        return f'{who}: {t}{plus}' if who else None
    if p:
        return None
    m = re.match(r'(feminine singular|feminine plural|masculine plural|masculine singular|plural|feminine)( of|$)', gloss)
    return m[1] + ' form' if m else None


REFERS = re.compile(r'((?:female equivalent|diminutive|augmentative|pejorative|superlative degree|synonym|alternative form|alternative spelling|alternative letter-case form|obsolete spelling|obsolete form|archaic form|archaic spelling|nonstandard form|misspelling|pronunciation spelling|clipping|ellipsis|abbreviation|initialism|acronym) of) ([^:,;(“]+)$')


def head(e):
    x = ''
    for h in e.get('head_templates', []):
        x = h.get('expansion', '')
        break
    w, pos = e['word'], e['pos']
    if pos == 'verb' or not x.startswith(w):
        return ''
    x = x[len(w):].strip()
    g = re.match(r'(?:m or f by sense|m or f|f or m|m|f)(?: (?:pl|sg))?\b', x)
    out = g[0] if g else ''
    forms = re.search(r'\((.*)\)', x)
    keep = []
    if forms:
        for part in re.split(r', (?=(?:plural|feminine|masculine|comparative|superlative|diminutive|augmentative|neuter|apocop)\b)', forms[1]):
            if re.match(r'(plural|feminine plural|feminine|masculine plural|masculine|comparative) ', part) and len(part) < 60:
                keep.append(part)
    return out + '|' + ', '.join(keep)


def conjugation(e):
    """[ -ing, participle, present*6, past*6, imperfect*6, future*6, conditional*6, subjunctive*6, command*4 ] or None"""
    cell = {}
    for f in e.get('forms', []):
        t = set(f.get('tags', []))
        if f.get('source') != 'conjugation' or f['form'] in ('-', ''):
            continue
        if t & {'with-voseo', 'dative', 'accusative', 'combined-form', 'object-first-person', 'object-second-person', 'object-third-person', 'negative',
                'table-tags', 'inflection-template', 'obsolete', 'rare', 'proscribed'}:
            continue
        if 'gerund' in t:
            cell.setdefault('ger', f['form']); continue
        if 'participle' in t:
            if 'masculine' in t and 'singular' in t: cell.setdefault('part', f['form'])
            continue
        p = 0 if 'first-person' in t else 1 if 'second-person' in t else 2 if 'third-person' in t else None
        if p is None or ('singular' in t) == ('plural' in t):
            continue
        i = p + (3 if 'plural' in t else 0)
        if 'formal' in t:
            i = 2 if 'singular' in t else 5
        tense = ('com' if 'imperative' in t else
                 'sub' if {'present', 'subjunctive'} <= t else
                 None if 'subjunctive' in t else
                 'con' if 'conditional' in t else
                 'pre' if 'present' in t else 'pas' if 'preterite' in t else 'imp' if 'imperfect' in t else 'fut' if 'future' in t else None)
        if tense:
            cell.setdefault((tense, i), f['form'])
    if ('pre', 2) not in cell and ('pre', 5) not in cell:
        return None
    row = [cell.get('ger', ''), cell.get('part', '')]
    for t in ('pre', 'pas', 'imp', 'fut', 'con', 'sub'):
        row += [cell.get((t, i), '') for i in range(6)]
    return row + [cell.get(('com', i), '') for i in (1, 2, 4, 5)]


def main():
    src, freq = sys.argv[1:3]
    rank = {}
    for i, w in enumerate(json.load(open(freq))):
        rank.setdefault(w, i + 1)
    mains = json.load(open(os.path.join(HERE, 'main-meanings.json')))
    # Names, abbreviations and foreign words that are only common because of films and news.
    hidden = set(json.load(open(os.path.join(HERE, 'not-everyday.json'))))
    entries, forms, verbs = {}, collections.defaultdict(list), {}
    for line in gzip.open(src, 'rt', encoding='utf-8'):
        e = json.loads(line)
        w, pos = e['word'], e.get('pos')
        if pos in SKIP_POS or '\t' in w or not bare(w):
            continue
        groups, seen = [], set()
        for s in e.get('senses', []):
            g = [tidy(x) for x in s.get('glosses') or []]
            tags = set(s.get('tags', []))
            if not g or tags & {'no-gloss', 'empty-gloss'} or g[-1].startswith('Used other than figuratively'):
                continue
            raw = tidy((s.get('raw_glosses') or g)[-1])
            is_form = s.get('form_of') and pos in ('verb', 'noun', 'adj', 'name', 'num') and not tags & {'diminutive', 'augmentative', 'superlative'} \
                and not re.match(r'(female|male|feminine|masculine) equivalent', g[-1]) and '“' not in g[-1].split(' of ')[0]
            if is_form:
                target = re.sub(r' combined with .*', '', s['form_of'][0]['word'])
                parts = [p for p in (g[1:] if g[0].startswith('inflection of') else [g[-1]])] or [g[-1]]
                for p in parts:
                    if g[0].startswith('only used in'):
                        p = g[-1].split(', ', 1)[-1]
                    lab = form_label(p)
                    if lab and target != w and (target, lab) not in forms[w]:
                        forms[w].append((target, lab))
                continue
            label, gloss = split_label(raw, g[-1])
            label = clean_label(label)
            if (label, gloss) in seen:
                continue
            seen.add((label, gloss))
            sense = [gloss, label] + example(s)
            parent = g[0] if len(g) > 1 else None
            if parent and groups and groups[-1][0] == parent:
                groups[-1][1].append(sense)
            elif parent:
                groups.append([parent, [[parent, ''], sense]])
            else:
                groups.append([gloss, [sense]])
        if groups:
            def weight(gr):
                labs = [s[1] for s in (gr[1][1:] or gr[1])]
                return min(3 if OLD.search(l) else 2 if REGION.search(l) and 'Spain' not in l else 0 for l in labs)
            groups.sort(key=weight)
            senses = [s + ([''] * (4 - len(s)) + [1] if i else []) for _, gr in groups for i, s in enumerate(gr)]
            entries.setdefault(w, []).append([POS.get(pos, pos), head(e), senses])
        if pos == 'verb' and e.get('forms'):
            c = conjugation(e)
            if c:
                if w == 'haber':
                    c[38:] = [''] * 4  # its commands are not used today
                verbs.setdefault(w, c)

    # A wrong or old spelling with the same letters as the real word ("buenos dias") must not hide it.
    for w in list(entries):
        refs = [re.match(r'(?:misspelling|Anglicization|obsolete spelling|obsolete form|archaic spelling|archaic form|nonstandard spelling|nonstandard form|superseded spelling|pronunciation spelling) of ([^:,;(“.]+)', s[0]) for b in entries[w] for s in b[2]]
        if refs and all(m and m[1].strip() != w and m[1].strip() in entries and bare(m[1]) == bare(w) for m in refs):
            del entries[w]
    # "diminutive of casa" alone does not help a beginner: add what casa means.
    def meaning(w):
        if w in mains:
            return re.sub(r'\s*\((?:fe)?male\)', '', mains[w]) if '“' not in mains[w] else ''
        senses = [s for b in entries.get(w, []) for s in b[2] if len(s) < 5]
        best = [s for s in senses if not REGION.search(s[1]) and not OLD.search(s[1])] or senses
        return best[0][0] if best and not REFERS.match(best[0][0]) and '“' not in best[0][0] and len(best[0][0]) < 80 else ''
    notes = []
    for w, blocks in entries.items():
        for b in blocks:
            for s in b[2]:
                m = REFERS.match(s[0])
                if m and m[2] != w and meaning(m[2]):
                    notes.append((s, f'{s[0]} (“{meaning(m[2])}”)'))
    for s, text in notes:
        s[0] = text

    lines = []
    for w, blocks in entries.items():
        r = 99999 if w in hidden else rank.get(w) or (rank.get(w.lower()) if w.lower() not in entries or w.lower() in hidden else None) or 99999  # Filipinas
        lines.append((1500 if w in mains and r > 6000 else r, w, blocks))  # checked words are everyday words
    # Fixed phrases and "se" verbs that have no page of their own: only the checked meaning.
    lines += [(rank[w] if rank.get(w, 9999) <= 6000 else 1500, w, []) for w in mains if w not in entries]
    lines.sort(key=lambda x: (x[0], ' ' in x[1], len(x[1]), x[1]))

    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.txt') or f == 'index.json':
            os.remove(os.path.join(OUT, f))
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    index = {'entries': [], 'forms': {}, 'verbs': '', 'count': len(lines), 'forms_count': 0}

    def put(name, text):
        data = text.encode()
        file = f'{name}-{hashlib.sha256(data).hexdigest()[:8]}.txt'
        open(os.path.join(OUT, file), 'wb').write(data)
        return file
    # One line per word: word, rank, main meaning, blocks. Most common words first.
    text, size, part = [], 0, 0
    for r, w, blocks in lines:
        l = f'{w}\t{r if r < 99999 else ""}\t{mains.get(w, "")}\t{dump(blocks)}'
        text.append(l); size += len(l)
        if size > 2_500_000:
            index['entries'].append(put(f'words{part}', '\n'.join(text))); text, size, part = [], 0, part + 1
    if text:
        index['entries'].append(put(f'words{part}', '\n'.join(text)))
    # Forms by first letter: \n key \t form \t lemma \t label numbers \t lemma \t ...
    labels, shards = {}, collections.defaultdict(list)
    for w, fs in forms.items():
        by = collections.OrderedDict()
        for lemma, lab in fs:
            if lemma in entries or lemma in forms:
                by.setdefault(lemma, []).append(str(labels.setdefault(lab, len(labels))))
        if by:
            k = bare(w); index['forms_count'] += 1
            shards[k[0] if 'a' <= k[0] <= 'z' else '_'].append(f'{k}\t{"" if w == k else w}\t' + '\t'.join(f'{l}\t{",".join(n)}' for l, n in by.items()))
    for k in sorted(shards):
        index['forms'][k] = put('forms-' + k, '\n' + '\n'.join(sorted(shards[k])) + '\n')
    index['labels'] = list(labels)
    index['verbs'] = put('verbs', '\n' + '\n'.join(f'{v}\t{"|".join(c)}' for v, c in sorted(verbs.items()) if v in rank or v in mains) + '\n')
    open(os.path.join(OUT, 'index.json'), 'w').write(dump(index))
    print(len(lines), 'words and phrases,', index['forms_count'], 'forms,', len(labels), 'labels')


if __name__ == '__main__':
    main()
