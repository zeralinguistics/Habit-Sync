#!/usr/bin/env python3
"""Builds js/foods-world.js: dishes and ingredients from USDA FoodData Central and packaged foods from Open Food Facts, every row checked.

    python3 -I build_world.py --fndds <dir> --sr <dir> --off <rows.tsv> [--out ../../js/foods-world.js] [--report WORLD.md]

--fndds  the unpacked "Survey foods" CSV release (2024-10-31), --sr the unpacked "SR Legacy" CSV release (2018-04): https://fdc.nal.usda.gov (public domain, CC0).
--off    a tab-separated extract of the Open Food Facts export (Open Database License), columns as listed in OFF_COLS below.

The owner's own table (IFCT 2017 and recipes, nutri-data.js) always wins over this one. Values are per 100 g, exactly as the source gives them; a row that
fails a check is left out, never repaired. The checks: nothing can weigh more than it weighs, no part larger than its whole, the energy must follow from the
macros, a dry food must be dry (this catches values typed per serving), each kind of food must lie in its possible energy range, and copies of one product must agree.
"""
import argparse, collections, csv, math, re, sys, unicodedata, os

COLS = 'k p c f fi su sf ch na kk ca fe mg zn ph va vc vd ve vk b1 b2 b3 b6 fo n3'.split()
DEC = dict(k=0, p=1, c=1, f=1, fi=1, su=1, sf=1, ch=0, na=0, kk=0, ca=0, fe=2, mg=0, zn=2, ph=0, va=0, vc=1, vd=1, ve=2, vk=1, b1=2, b2=2, b3=1, b6=2, fo=0, n3=2)
# the short nutrient numbers of FoodData Central (nutrient.csv, nutrient_nbr)
NBR = {'208': 'k', '203': 'p', '205': 'c', '204': 'f', '291': 'fi', '269': 'su', '606': 'sf', '601': 'ch', '307': 'na', '306': 'kk', '301': 'ca', '303': 'fe', '304': 'mg',
       '309': 'zn', '305': 'ph', '320': 'va', '401': 'vc', '328': 'vd', '323': 've', '430': 'vk', '404': 'b1', '405': 'b2', '406': 'b3', '415': 'b6', '417': 'fo',
       '221': 'alc', '619': '_ala', '629': '_epa', '631': '_dpa', '621': '_dha', '851': '_ala2'}
OFF_COLS = ('code name generic quantity brands cats maincat pnns countries serving sq pq errors scans complete modified states k kj e p c f fi su sf tf ch na pol alc kk ca fe mg zn ph '
            'va vc vd ve vk b1 b2 b3 b6 fo').split()
drop = collections.Counter()
why = collections.defaultdict(list)


def no(reason, name):
    drop[reason] += 1
    if len(why[reason]) < 6:
        why[reason].append(name[:70])
    return None


def fl(x):
    try:
        v = float(x)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------- checks every row must pass
def physical(v, name, wet_ok=True):
    """v per 100 g. Returns True when the numbers can exist together."""
    k, p, c, f, fi = v['k'], v['p'], v['c'], v['f'], v.get('fi') or 0
    if min(k, p, c, f, fi) < 0 or k > 902 or max(p, c, f, fi) > 100.5:
        return no('impossible number', name)
    if p + c + f + (v.get('alc') or 0) > 103:
        return no('parts weigh more than the food', name)
    if (v.get('su') or 0) > c + 1 or (v.get('sf') or 0) > f + .6:
        return no('sugar above carbohydrate or saturated above total fat', name)
    return True


def energy_ok(v, tol=.12, floor=12):
    """Energy against the macros, whichever way the label counts fibre (inside or beside the carbohydrate)."""
    k, p, c, f, fi, al, po = v['k'], v['p'], v['c'], v['f'], v.get('fi') or 0, v.get('alc') or 0, v.get('pol') or 0
    base = 4 * p + 9 * f + 7 * al
    can = [base + 4 * c, base + 4 * c + 2 * fi, base + 4 * max(0, c - fi) + 2 * fi, base + 4 * max(0, c - fi), base + 4 * max(0, c - po) + 2.4 * po + 2 * fi, base + 4 * max(0, c - po - fi) + 2.4 * po]
    return min(abs(k - x) for x in can) <= max(tol * k, floor)


# ---------------------------------------------------------------- USDA
def usda(d, short):
    nb = {}
    for r in csv.DictReader(open(os.path.join(d, 'nutrient.csv'), encoding='utf-8')):
        n = r['nutrient_nbr'].split('.')[0] if r['nutrient_nbr'].endswith('.0') else r['nutrient_nbr']
        nb[r['nutrient_nbr'] if short else r['id']] = n
    foods = {r['fdc_id']: r for r in csv.DictReader(open(os.path.join(d, 'food.csv'), encoding='utf-8'))}
    V = collections.defaultdict(dict)
    for r in csv.DictReader(open(os.path.join(d, 'food_nutrient.csv'), encoding='utf-8')):
        c = NBR.get(nb.get(r['nutrient_id'], ''))
        if c and r['fdc_id'] in foods and r['amount'] != '':
            V[r['fdc_id']][c] = float(r['amount'])
    P = collections.defaultdict(list)
    for r in csv.DictReader(open(os.path.join(d, 'food_portion.csv'), encoding='utf-8')):
        g, a = fl(r['gram_weight']), fl(r['amount'])
        if g and g > 0:
            P[r['fdc_id']].append((int(r['seq_num'] or 0), r['portion_description'] or '', r['modifier'] or '', g, a or 1))
    for i, v in V.items():
        ala = v.pop('_ala2', None)
        base = v.pop('_ala', 0)
        v['n3'] = (ala if ala is not None else base) + v.pop('_epa', 0) + v.pop('_dpa', 0) + v.pop('_dha', 0)
    return foods, V, P


SWEET = {'1402', '5502', '5504', '5506', '5702', '5704', '5802', '5804', '5806', '7202', '7204', '7206', '8802', '8806', '4602'}
OUTSIDE = {'3504', '3602', '3702', '3703', '3704', '3740', '3742', '5002', '5004', '6804', '2204', '7506', '7502', '7504'}
SKIPCAT = {'9999', '7702', '7704', '6489', '9802'} | {str(x) for x in range(9002, 9603)}


def clean(n):
    n = re.sub(r',?\s*\bNFS\b', '', n)
    n = re.sub(r'\s*\((?:include|formerly|includes)[^)]*\)', '', n, flags=re.I)
    n = re.sub(r'[`\\|$]', '', n)
    n = re.sub(r'\s+', ' ', n).strip(' ,;')
    return n[:1].upper() + n[1:]


def unit_of(desc):
    u = re.sub(r'\(.*?\)', '', desc).strip().lower()
    u = re.sub(r'^1\s+', '', u)
    if re.match(r'^[\d/.-]', u):
        return None
    u = re.split(r',| yields| nfs|, any', u)[0]
    for a, b in ((r'^(?:small|medium|large|regular|thin|thick)(?: ?(?:or|/) ?(?:small|medium|large|regular|thin|thick|very thin|very thick))+ (?=\w)', ''), (r'\bpiece/slice\b', 'slice'),
                 (r'^regular or 6" submarine$', 'sub'), (r'^miniature/bite size$', 'mini'), (r'^miniature/slider$', 'mini'), (r'^small/regular ', ''), (r'^small/regular$', 'regular'),
                 (r'^individual container$', 'container'), (r'^(small|medium|large) single serving bag$', r'\1 bag'), (r'^prepackaged single serving$', 'pack'), (r'^regular (?=\w)', ''),
                 (r'^medium (?=slice|piece|fillet|egg)', ''), (r'^whole$', 'piece'), (r'^item$', 'piece'), (r'^tablespoon$', 'tbsp'), (r'^teaspoon$', 'tsp'), (r'^package$', 'pack'), (r'^packet$', 'pack'),
                 (r'^can or bottle$', 'can'), (r'^whole fish$', 'fish')):
        u = re.sub(a, b, u)
    u = u.strip()
    if u in NOUN:
        return u
    w = [x for x in re.split(r"[ /]+", u) if x in NOUN]          # "large pancake" is a pancake, "small bag" a bag, "cup slices" a cup
    if u.startswith('cup'):
        return 'cup'
    if w:
        return w[-1]
    return 'piece' if re.match(r"^[a-z][a-z '/-]*$", u) and len(u) <= 24 else None


NOUN = set("cup tbsp tsp slice piece fillet sandwich container bag can bottle glass bowl pack pouch bar cookie cracker biscuit egg leaf stick strip roll bun bagel burrito taco fajita enchilada tamale pancake waffle crepe "
           "muffin doughnut croissant cupcake pastry pie tart link patty steak chop wing drumstick thigh breast leg shot drink cone scoop sundae serving ear stalk spear wedge ring ball block hamburger cheeseburger "
           "wrap tortilla pita puri paratha papad potato carrot apple banana orange plantain olive fig apricot cherry nut half shell sub fish crab lobster clam oyster fritter breadstick pizza order".split())
BAD_U = re.compile(r'cubic inch|surface inch|fl oz|\boz\b|guideline|quantity not|100 calorie|dry, yields|foot long|extra.?large|tasting|quart|gallon|pound|\blb\b|bite|crust not|snack-size|cracker-size', re.I)


def portion(ps):
    """the household amount closest to what people usually take ('Quantity not specified' in the survey table is exactly that weight)"""
    qns = next((g for s, d, m, g, a in ps if d.startswith('Quantity not')), None)
    best = None
    for s, d, m, g, a in ps:
        t = d or m
        if d.startswith('Quantity not') or BAD_U.search(t):
            continue
        u = unit_of(('1 ' if not d else '') + t if not d else d)
        w = g / a if not d else g
        if not u or w < 2 or w > 900:
            continue
        sc = abs(math.log(w / qns)) if qns else s * .15
        sc += .05 * s
        if u.startswith('mini'):
            sc += .8
        if u in ('cup',):
            sc += .12
        if best is None or sc < best[0]:
            best = (sc, u, w)
    if best and (best[0] < 1.4 or not qns):
        return best[1], round(best[2], 1 if best[2] < 10 else 0)
    if qns and qns >= 5:
        return 'serving', round(qns)
    return 'serving', 100


# what is searched for most, so that "chicken" finds a curry before chicken feet (order of the list does not matter)
COMMON = re.compile(r'^(?:' + '|'.join((
    r'chicken (?:curry|nuggets|breast.*|thigh.*|wing.*|drumstick.*|tenders.*|soup.*|salad.*|fillet.*|kiev|noodle soup.*|tikka.*|parmigiana.*|with .*)', r'butter chicken.*', r'biryani.*', r'fried rice.*', r'rice, (?:white|brown|cooked).*', r'egg, whole.*',
    r'egg omelet.*', r'egg, (?:boiled|fried|scrambled|poached).*', r'egg (?:white|curry|roll|salad|sandwich).*', r'pizza,? (?:cheese|with pepperoni|with meat|with chicken).*(?:restaurant|medium crust|thin crust|fast food).*', r'pizza, cheese.*', r'burrito.*', r'taco.*', r'quesadilla.*',
    r'nachos.*', r'cheeseburger.*', r'hamburger.*', r'hot dog.*', r'french fries.*', r'potato, (?:french fries|mashed|baked|chips|boiled).*', r'potato chips.*', r'pasta with .*', r'spaghetti.*', r'lasagna.*', r'macaroni.*', r'ramen.*', r'pad thai.*', r'lo mein.*', r'chow mein.*',
    r'sushi.*', r'dumpling.*', r'spring roll.*', r'falafel.*', r'hummus.*', r'shawarma.*', r'gyro.*', r'kebab.*', r'sandwich.*', r'submarine.*', r'wrap.*', r'soup, .*', r'salad.*', r'bread, (?:white|whole wheat|naan|pita|garlic|multigrain|sourdough).*', r'bagel.*', r'croissant.*', r'muffin.*',
    r'pancake.*', r'waffle.*', r'french toast.*', r'doughnut.*', r'cookie, (?:chocolate chip|oatmeal|butter).*', r'brownie.*', r'cake, (?:chocolate|vanilla|cheese|carrot|sponge|pound).*', r'cheesecake.*', r'ice cream.*', r'chocolate (?:milk|candy|cake).*', r'milk chocolate.*', r'milk, .*',
    r'yogurt.*', r'cheese, (?:cheddar|mozzarella|cream|cottage|parmesan|feta|swiss|american).*', r'butter, .*', r'peanut butter.*', r'almonds.*', r'cashews.*', r'peanuts.*', r'walnuts.*', r'pistachio.*', r'apple, raw', r'banana, raw', r'orange, raw', r'mango, raw', r'grapes, raw', r'watermelon, raw',
    r'pineapple, raw', r'strawberries, raw', r'blueberries, raw', r'papaya, raw', r'guava, raw', r'pear, raw', r'kiwi.*raw', r'pomegranate, raw', r'avocado, raw', r'peach, raw', r'plum, raw', r'dates?', r'raisins.*', r'broccoli.*', r'carrots.*', r'cucumber.*raw.*', r'tomatoes.*raw.*', r'onions.*',
    r'spinach.*', r'cauliflower.*', r'cabbage.*', r'green beans.*', r'corn.*', r'peas.*', r'mushrooms.*', r'beans.*', r'lentils.*', r'chickpeas.*', r'tofu, .*', r'fish, .*', r'salmon.*', r'tuna.*', r'shrimp.*', r'beef.*', r'steak.*', r'pork.*', r'bacon.*', r'sausage.*', r'ham.*', r'turkey.*', r'lamb.*',
    r'coffee, .*', r'tea, .*', r'beer.*', r'wine.*', r'soft drink, cola', r'orange juice.*', r'apple juice.*', r'lemonade.*', r'smoothie.*', r'oatmeal.*', r'cereal.*', r'granola.*', r'popcorn.*', r'pretzels.*', r'crackers.*', r'honey', r'jam.*', r'ketchup', r'mayonnaise.*', r'mustard', r'olive oil', r'sugar, white.*',
    r'chicken, breast, skinless.*', r'curry.*', r'samosa', r'tandoori.*', r'palak.*', r'paneer.*', r'dal', r'roti', r'naan.*', r'chapp?ati.*', r'puri', r'paratha', r'dosa.*', r'idli', r'gulab.*', r'lassi.*', r'chow.*', r'teriyaki.*', r'fried chicken.*', r'momo.*')) + r')$', re.I)
FANCY = re.compile(r'school|dehydrat|from dry|reduced sodium|low sodium|canned|nonfat|not eaten|from frozen|ready.to.heat|no added fat|NS as|diet|light|fat free|gluten.free|reduced fat|low fat|made with|instant|decaf|lowfat|unsweetened|sweetened|with sauce|margarine|\bback\b|\bneck\b|\bribs\b|ground|meatless|pickled|koyadofu|feet|gizzard|liver|heart|tail|skin$|\bskin\b', re.I)


def rows_fndds(d):
    foods, V, P = usda(d, True)
    out = []
    for i, r in foods.items():
        n0, cat, v = r['description'], r['food_category_id'], V[i]
        if cat in SKIPCAT:
            no('survey: baby food, water, powders and uncategorised', n0); continue
        if re.search(r'\bNS as to\b|\bfor use\b|\bschool\b|infant|toddler|\bbaby\b|excluding|including carrots|dark.green leafy|as ingredient|made with NS|\bNo sauce, no\b|commodity|Not further', n0, re.I):
            no('survey: unspecified, school or in-between variant', n0); continue
        if not all(x in v for x in 'kpcf'):
            no('survey: incomplete', n0); continue
        n = clean(n0)
        if len(n) > 78:
            no('survey: name too long to read', n0); continue
        if not physical(v, n0):
            continue
        if not energy_ok(v, .16, 14):
            no('survey: energy does not follow from the macros', n0); continue
        u, g = portion(P[i])
        if cat[:2] in ('71', '72', '73', '10', '12', '70') and (g < 100 or u == 'piece'):
            u, g = 'cup', g if g >= 100 else 240
        out.append(dict(n=n, b='', u=u, g=g, fl=('s' if cat in SWEET else '') + ('o' if cat in OUTSIDE else ''), src='f', pop=5 + (3 if COMMON.match(n) else 0) - (1 if FANCY.search(n) else 0), v=v))
    return out


SRKEEP = {'1', '2', '4', '5', '9', '11', '12', '15', '16', '17', '20', '21', '25', '10', '13'}
SRNO = re.compile(r'infant|baby|alaska native|commodity|industrial|unenriched|\bUSDA\b|imitation, |separable|trimmed|all grades|select|choice|prime|mechanically|navajo|hopi|apache|shoshone|southwest|'
                  r'formulated|frozen, (?:un)?|canned|dehydrat|sulfured|with sodium added|low sodium|without added|with added|enriched, w|year round|giblets|skin only|back,|neck,|stewed|stewing|roasting|cornish|capons|'
                  r'heated|batter|solids|solution|packed in|extruded|nonfat dry|shortening|margarine|butter oil|fluid, 3\.7|human|imported|new zealand|australian|composite|variety meats|by-products|enhanced|\bfast foods\b, .*(?:with|from).{40,}', re.I)
SRPRE = re.compile(r"^(?:Nuts|Seeds|Spices|Fish|Crustaceans|Mollusks|Cereals|Beverages|Snacks|Candies|Finfish|Restaurant|Oil),\s*", re.I)


def rows_sr(d, have):
    foods, V, P = usda(d, False)
    out = []
    for i, r in foods.items():
        n0, cat, v = r['description'], r['food_category_id'], V[i]
        if cat not in SRKEEP:
            no('SR: group covered by the survey table', n0); continue
        if SRNO.search(n0) or (cat in ('10', '13', '17') and not re.search(r'\bground\b|goat|liver', n0, re.I)):
            no('SR: technical cut, commodity or processed variant', n0); continue
        if not all(x in v for x in 'kpcf'):
            no('SR: incomplete', n0); continue
        n, b = n0, ''
        if cat in ('21', '25'):
            m = re.match(r"^([A-Z][A-Za-z'’.&\- ]*?),\s+(.+)$", n0)
            if m and sum(ch.isupper() for ch in m.group(1)) >= .6 * sum(ch.isalpha() for ch in m.group(1)) and len(m.group(1)) > 3:
                b, n = brand(m.group(1)), m.group(2)
        oil = n0.startswith('Oil,')
        n = SRPRE.sub('', n)
        n = re.sub(r',?\s*\b(?:broilers? or fryers|broiler or fryer|meat only|raw \(Includes foods for USDA.*?\)|includes foods for usda.*$)', '', n, flags=re.I)
        n = clean(re.sub(r'\(.*?usda.*?\)', '', n, flags=re.I))
        if oil:
            n = clean(n.split(',')[0]) + ' oil'
        if len(n) > 70 or len(n) < 3:
            no('SR: name too long to read', n0); continue
        if n.lower() in have and not b:
            no('SR: already in the survey table', n0); continue
        if not physical(v, n0):
            continue
        if not energy_ok(v, .2, 18) and cat != '2':
            no('SR: energy does not follow from the macros', n0); continue
        u, g = portion(P[i])
        if cat == '2':
            sp = [(g2 / a) for s, d2, m, g2, a in P[i] if 'tsp' in m]
            u, g = ('tsp', round(sp[0], 1)) if sp and sp[0] >= .4 else ('serving', 5)
        if oil:
            u, g = 'tbsp', 14
        have.add(n.lower())
        out.append(dict(n=n, b=b, u=u, g=g, fl='o' if cat in ('21', '25') else '', src='r', pop=(4 if not b else 3) + (2 if COMMON.match(n) and not b else 0) - (1 if FANCY.search(n) else 0), v=v))
    return out


# ---------------------------------------------------------------- Open Food Facts
BRANDS = {'kfc': 'KFC', 'mtr': 'MTR', 'iD': 'iD', 'id': 'iD', 'nh': 'NH', 'mdh': 'MDH', 'mars': 'Mars', 'm&m\'s': "M&M's", 'itc': 'ITC', 'mcdonald\'s': "McDonald's", 'mccain': 'McCain', 'pringles': 'Pringles', '7up': '7UP', 'bk': 'BK'}


ALIAS = [(r'^haldiram.*', "Haldiram's"), (r'^nestl[eé].*', 'Nestlé'), (r'^magg?ie?s?$', 'Maggi'), (r'^brit(?:t?an+ia|yana|tannia).*', 'Britannia'), (r'^mother (?:dairy|diary|diery).*', 'Mother Dairy'), (r"^lay'?s$", "Lay's"),
         (r'^cadb.*', 'Cadbury'), (r'^kell?ogg?.*', "Kellogg's"), (r'^yoga ?bars?$', 'Yogabar'), (r"^hersh[ey]*'?s?$", "Hershey's"), (r'^muscle ?blaze.*', 'MuscleBlaze'), (r'^red ?bull$', 'Red Bull'), (r'^(?:the )?coca[- ]?cola.*', 'Coca-Cola'),
         (r'^parle.*', 'Parle'), (r'^amul.*', 'Amul'), (r'^sun ?feast.*', 'Sunfeast'), (r'^bikaji.*', 'Bikaji'), (r'^bikano.*', 'Bikano'), (r"^mc ?donald'?s?$", "McDonald's"), (r'^mc ?cain.*', 'McCain'), (r'^quaker.*', 'Quaker'), (r'^pepsi ?co.*', 'PepsiCo'),
         (r'^tropicana.*', 'Tropicana'), (r'^saffola.*', 'Saffola'), (r'^aashirva+d.*', 'Aashirvaad'), (r'^tata sampan+.*', 'Tata Sampann'), (r'^gits.*', 'Gits'), (r'^mtr.*', 'MTR'), (r'^id(?: fresh.*)?$', 'iD'), (r'^epigamia.*', 'Epigamia'),
         (r'^milky ?mist.*', 'Milky Mist'), (r'^too ?yum+.*', 'Too Yumm!'), (r"^dr\.? ?oetker.*", 'Dr. Oetker'), (r"^sainsbury'?s.*", "Sainsbury's"), (r'^tesco.*', 'Tesco'), (r"^m ?& ?s|^marks ?(?:&|and) ?spencer.*", 'M&S'), (r"^kirkland.*", 'Kirkland'),
         (r"^trader joe'?s$", "Trader Joe's"), (r'^waitrose.*', 'Waitrose'), (r'^asda.*', 'Asda'), (r'^morrisons.*', 'Morrisons'), (r'^ben ?(?:&|and) ?jerry.*', "Ben & Jerry's"), (r'^snickers.*', 'Snickers'), (r'^oreo.*', 'Oreo'), (r'^kurkure.*', 'Kurkure'),
         (r'^pintola.*', 'Pintola'), (r'^my ?fitness.*', 'MyFitness'), (r'^the whole truth.*', 'The Whole Truth'), (r'^super ?you.*', 'SuperYou'), (r'^rite ?bite.*', 'RiteBite'), (r'^optimum nutrition.*|^on$', 'Optimum Nutrition'), (r'^my ?protein.*', 'Myprotein')]
ALIAS = [(re.compile(a, re.I), b) for a, b in ALIAS]


def brand(b):
    b = re.sub(r'\s+', ' ', re.sub(r'[`\\|$]', '', b)).strip(' ,.')
    b = re.sub(r'(?i)[\s,]*\b(?:pvt|private|ltd|limited|llp|inc|gmbh|s\.?p\.?a|s\.?a|co|company|industries|enterprises|corporation|corp|international|manufacturing|foods? (?:products|india)|india)\b\.?.*$', '', b).strip(' ,.&-') or b
    if b.lower() in BRANDS:
        return BRANDS[b.lower()]
    for rx, to in ALIAS:
        if rx.match(b):
            return to
    if b.isupper() and len(b) > 3 or b.islower():
        b = ' '.join(w[:1].upper() + w[1:].lower() for w in b.split(' '))
        b = re.sub(r"\bMcd", 'McD', b)
    if len(b) > 26:
        b = b[:26].rsplit(' ', 1)[0]
    return b.strip(' ,.&-')


def title(n):
    n = unicodedata.normalize('NFC', n)
    n = re.sub(r'&quot;|&amp;|&#\d+;|[`\\|$"“”™®©]', ' ', n)
    n = re.sub(r'\s*[-–,(]?\s*(?:net\s*(?:wt|weight)\.?:?\s*)?\d+(?:[.,]\d+)?\s*(?:kg|gms?|grams?|g|ml|l|ltr|litres?|oz)\b\.?\)?\s*$', '', n, flags=re.I)
    n = re.sub(r'^\d{5,}\s*', '', n)
    n = re.sub(r'\s+', ' ', n).strip(' ,.-–_/')
    if n.isupper() or n.islower():
        n = ' '.join(w if re.search(r'\d', w) and len(w) < 5 else w[:1].upper() + w[1:].lower() for w in n.split(' '))
    return n


ENG = {'India', 'United Kingdom', 'United States', 'Ireland', 'Australia', 'Canada', 'New Zealand', 'Singapore', 'United Arab Emirates', 'Malaysia', 'Philippines', 'South Africa', 'Hong Kong', 'Qatar',
       'Saudi Arabia', 'Kuwait', 'Oman', 'Bahrain', 'Sri Lanka', 'Nepal', 'Bangladesh', 'Pakistan', 'World', 'Thailand', 'Indonesia', 'Maldives', 'Kenya', 'Nigeria', 'Ghana'}
NOTENG = re.compile(r"\b(?:de|du|des|la|le|les|au|aux|et|sans|avec|pour|lait|fromage|pain|jus|eau|beurre|poulet|oeufs?|biscuits? (?:au|aux)|mit|und|ohne|aus|der|die|das|milch|k[aä]se|brot|butter?milch|zucker|el|los|las|con|sin|"
                    r"leche|queso|galletas?|agua|aceite|pan|di|il|gli|senza|latte intero|formaggio|biscotti|acqua|olio|met|zonder|kaas|melk|brood|bez|z|na|sa|ze|og|med|uden|och|utan|com|sem|leite|bio|crème|légumes|fruits? rouges|sirop|chocolat)\b", re.I)
# kinds of packaged food: (pattern on categories and name, lowest and highest possible kcal per 100 g, least dry weight of the macros, flags)
KIND = [
    ('oil', r'vegetable oils|olive oils|cooking oil|\boil\b(?!.*(?:tuna|sardine|pickle|roast|snack|in oil))', 780, 902, 88, ''),
    ('ghee or butter', r'\bghee\b|\bbutters?\b(?!.*(?:peanut|almond|cookie|biscuit|milk|chicken|masala|naan|cocoa|cashew|nut|scotch|popcorn|croissant|bread|murukku|jam))', 330, 902, 38, ''),
    ('nut butter', r'peanut butter|almond butter|nut butters?', 420, 720, 82, ''),
    ('crisps and namkeen', r'crisps|chips(?! ahoy)|namkeen|bhujia|sev\b|mixture\b|kurkure|nachos|puffs|murukku|chakli|makhana|popcorn|salty snacks|extruded|papad|khakhra|mathri|boondi', 280, 660, 78, 'o'),
    ('biscuit or cake', r'biscuits?|cookies?|crackers?|wafers?|rusks?|shortbread', 330, 590, 80, 's'),
    ('chocolate', r'chocolates?(?!.*(?:milk\b.*drink|drink|shake|cereal|spread|protein|ice cream|flakes|powder|syrup|milkshake|oats|muesli|cake|yogh?urt|beverage))|cocoa and chocolate products', 380, 680, 82, 's'),
    ('sweets', r'cand(?:y|ies)|toffees?|lollipops?|chikki|gummies|jell(?:y|ies) (?:cand|bean)', 230, 560, 55, 's'),
    ('noodles, dry', r'instant noodles|dried noodles|noodles?(?!.*(?:sauce|cooked|ready|fresh|udon))|vermicelli', 300, 560, 70, 'o'),
    ('pasta, dry', r'dry pastas|\bpastas?\b(?!.*(?:sauce|ready|salad|fresh|filled|cooked|meal))|macaroni(?! and)|spaghetti(?!.*(?:sauce|hoops|in ))', 310, 420, 74, ''),
    ('cereal or oats', r'breakfast cereals|mueslis?|granolas?|\boats?\b(?!.*(?:milk|drink|bar|cookie|biscuit))|corn ?flakes', 300, 560, 74, ''),
    ('flour, rice or pulses', r'\bflours?\b|\batta\b|\bbesan\b|\bsooji\b|\brava\b|\brice(?:s)?\b(?!.*(?:cake|noodle|pudding|cooked|ready|microwave|drink|milk|cracker|vinegar))|\bdals?\b(?!.*(?:makhani|tadka|fry|ready|curry))|lentils?(?!.*(?:soup|cooked|curry|crisp|chips))|pulses', 300, 420, 72, ''),
    ('nuts and seeds', r'\balmonds?\b(?!.*(?:milk|drink|bar|choco|cookie|biscuit))|cashews?|pistachios?|walnuts?|\bpeanuts?\b(?!.*(?:bar|choco|chikki))|mixed nuts|\bnuts\b|\bseeds\b', 400, 740, 74, ''),
    ('protein powder', r'protein powders?|whey|isolate|mass gainer|bodybuilding supplements', 320, 460, 72, ''),
    ('bar', r'\bbars?\b', 250, 600, 68, ''),
    ('honey, syrup or sugar', r'\bhoneys?\b|\bsyrups?\b|jaggery|\bsugars?\b(?!.*(?:free|less|no added))', 220, 405, 55, 's'),
    ('jam', r'\bjams?\b|marmalades?|fruit spreads?', 60, 320, 14, 's'),
    ('bread', r'\bbreads?\b(?!.*(?:stick|crumb))|\bbuns?\b|\bpavs?\b|bagels?|tortillas?|wraps?|parathas?|\bnaan\b|chapati|roti', 180, 420, 45, ''),
    ('ice cream', r'ice ?creams?|kulfi|frozen dessert|sorbets?', 60, 420, 15, 's'),
    ('cheese or paneer', r'\bpaneer\b|cheeses?', 60, 460, 12, ''),
    ('yogurt or curd', r'yogh?urts?|\bcurd\b|\bdahi\b|lassi|buttermilk|chaas|raita', 14, 190, 3, ''),
    ('milk or milk drink', r'\bmilks?\b(?!.*(?:powder|choco(?!late (?:milk|drink|flavou?red))|bar|biscuit|condensed|cake|rusk|sweet|peda|bread|cookie|toffee))|milkshakes?|cold coffee', 12, 140, 1, ''),
    ('soft drink or juice', r'sodas?|soft drinks?|colas?\b|juices?|nectars?|energy drinks?|sweetened beverages|iced teas?|lemonades?|sharbat|squash|flavou?red water|artificially sweetened beverages|carbonated', 0, 95, 0, 's'),
    ('sauce or ketchup', r'ketchups?|\bsauces?\b|mayonnaise|chutneys?|\bdips?\b|dressings?|mustards?|vinegars?', 5, 760, 1, ''),
    ('pickle', r'pickles?|\bachaar?\b', 5, 420, 2, ''),
    ('spice', r'masala(?!.*(?:chips|oats|peanut|noodle|makhana|papad|khakhra|munch|sev|ready|chana|dosa))|spices?|powder.*(?:chilli|turmeric|coriander|cumin)', 120, 560, 45, ''),
]
KIND = [(a, re.compile(b, re.I), c, d, e, f) for a, b, c, d, e, f in KIND]
# what a kind of food is made of, in g per 100 g: (nutrient, least, most, names it does not count for). A cola with 11 g of protein is a slip, not a cola.
MADE = {
    'soft drink or juice': (('p', 0, 2, r'protein|milk|soy|smoothie|latte|coffee|kefir|almond|shake|cocoa|yog|collagen|whey'), ('f', 0, 1.6, r'milk|coconut|latte|coffee|cream|smoothie|almond|shake|soy|cocoa|yog|oat|cashew')),
    'oil': (('p', 0, 1, r'^$'), ('c', 0, 3, r'spray|vinegar')),
    'ghee or butter': (('f', 34, 100, r'^$'), ('p', 0, 9, r'^$')),
    'nut butter': (('f', 28, 75, r'powder|chocolate|protein|jam'), ('p', 11, 40, r'chocolate|jam|cookie|honey|maple')),
    'crisps and namkeen': (('c', 18, 88, r'pork|egg|cheese|keto|protein|soya'), ('p', 1.5, 45, r'pop|corn|tapioca|cassava|puff')),
    'biscuit or cake': (('c', 34, 92, r'keto|protein|almond|low.?carb'), ('f', 1, 45, r'rusk|crispbread|cracker|rice|fat.?free|ice cream|cone|marie')),
    'chocolate': (('f', 12, 62, r'cand|toffee|syrup|biscuit|cookie|wafer|caramel|malt|cereal|marsh|protein|bar|orange|mint|cream|rice|fudge|éclair|eclair|powder|gem|button|nougat|smarties|milky|mars'), ('c', 12, 82, r'keto|zero|stevia|protein|unsweet|9\d ?%|100 ?%')),
    'noodles, dry': (('c', 38, 85, r'protein|soya|konjac|keto'), ('p', 5, 30, r'rice|glass|vermicelli|konjac|sweet potato|pho|starch')),
    'pasta, dry': (('c', 45, 85, r'protein|lentil|chick|soy|edamame|pea'), ('p', 7, 35, r'rice|corn|gluten')),
    'cereal or oats': (('p', 4, 45, r'^$'), ('c', 25, 92, r'keto|protein|low.?carb|bran|germ')),
    'flour, rice or pulses': (('p', 4.5, 55, r'corn ?flour|starch|tapioca|arrowroot|potato|cassava|banana|sabudana|rice flour|singhara|water chestnut|fruit'), ('f', 0, 12, r'almond|coconut|soy|peanut|flax|nut|oat|chia|seed|bran')),
    'nuts and seeds': (('f', 22, 80, r'chestnut|coconut|makhana|lotus|coffee|poppy|cumin|coriander|fennel|mustard|fenugreek|basil|sabja|trail|raisin|fruit|cranber|quinoa|pumpkin spice|roasted chana|gram|soy|candied|caramel'), ('p', 6, 45, r'chestnut|coconut|macadamia|pecan|trail|raisin|fruit|honey|coat|caramel|cranber|choc')),
    'protein powder': (('p', 30, 98, r'gain|mass|meal|shake|nutrition|kid|women|horlicks|ensure|carb'),),
    'honey, syrup or sugar': (('f', 0, 3, r'choc|caramel|butter|coconut|almond|tahini|nut|cream'), ('p', 0, 3.5, r'choc|malt|tahini|almond|caramel|nut')),
    'jam': (('p', 0, 2.5, r'peanut|chia|milk'), ('f', 0, 3, r'peanut|butter|curd|milk|chia|choc|nut')),
    'bread': (('p', 3.4, 26, r'cassava|rice|corn|gluten|tapioca'), ('f', 0, 26, r'garlic|cheese|croissant|puff|brioche|keto|butter')),
    'ice cream': (('p', .8, 14, r'sorbet|lolly|ice pop|popsicle|water|fruit|bar'),),
    'cheese or paneer': (('p', 5, 45, r'cream|mascarpone|vegan|spread|sauce|dip|plant|soft|triangle|coconut|slice|cake'), ('c', 0, 14, r'cake|sauce|dip|spread|vegan|plant|breaded|stick|ball|pasta|macaroni|pizza|cracker|puff|biscuit|sandwich|slice|bake|straw')),
    'yogurt or curd': (('p', 1.4, 16, r'lassi|drink|milk|chaas|coconut|almond|dessert|butter|mango|soy|oat|plant|rose|vegan'), ('f', 0, 12, r'^$')),
    'milk or milk drink': (('p', 1.4, 13, r'almond|coconut|oat|rice|cashew|hazelnut|plant|vegan|nut|coffee|drink|hemp|badam|thandai|rose|barista|pea'), ('f', 0, 9, r'coconut|cream|condensed|evaporated')),
}
MADE = {k: [(c, a, b, re.compile(x, re.I)) for c, a, b, x in v] for k, v in MADE.items()}
# words that say it is something else, wherever they stand in the name
NOTKIND = {'ghee or butter': r'peanut|almond|cashew|nut\b|cocoa|shea|cookie|biscuit|chicken|milk|scotch|popcorn|masala|apple|pumpkin|sunflower|seed|beans?|lettuce|squash|garlic bread|croissant|granola',
           'nuts and seeds': r'milk|drink|butter|spread|oil|bar\b|sauce|ice cream|cookie|biscuit|cake|yog|cereal|muesli|granola|chutney|curry|bread|cracker|crisp|chip|dip|flour|tea|sweet|barfi|katli|laddu|ladoo|eis',
           'oil': r'tuna|sardine|mackerel|anchov|tomato|crisp|chip|mayo|spread|roast|dressing|snack|makhana|balsamic|butter|artichoke|olives|pesto|cracker|free',
           'honey, syrup or sugar': r'free|unsweet|no sugar|yog|tea|coffee|coke|cola|cereal|nut|chicken|mustard|bar\b|oat|cake|biscuit|cookie|loop|pop|granola|bread|drink|water|cordial|lozenge|cough|sauce',
           'biscuit or cake': r'chicken|turkey|ham|beef|pancake|mix\b|ice cream|protein bar|cheese slices|wrap',
           'flour, rice or pulses': r'chicken|curry|fried|cooked|ready|tadka|makhani|biryani|salad|soup|cream of|meal|pulao|sushi|pudding|dolma|risotto|burger|noodle|instant|pouch|microwave|bread|tortilla|wrap',
           'crisps and namkeen': r'fries|olive|sausage|cereal|peanuts|pistachio|almond|cashew|cookie|chocolate|dip|salsa|cheese slices|nugget|protein',
           'noodles, dry': r'soup|sauce|ready|fresh|cooked|udon|pot\b|cup\b|stir|chicken noodle$|wok|salad|broth',
           'pasta, dry': r'sauce|salad|cooked|ready|filled|fresh|gnocchi|tortell|ravioli|chicken|bake|meal|with|soup|cup\b',
           'cheese or paneer': r'mac|pasta|cracker|puff|ball|cake|biscuit|pickle|sauce|dip|butter masala|tikka|sandwich|pizza|bread|twist|straw|nacho|chips|crisp|popcorn|wrap|roll|kulcha|paratha|makhani|curry|momo',
           'bread': r'spring roll|mix\b|crumb|protein|chicken|tilapia|turkey|chips|crisps|pudding|sauce|water',
           'milk or milk drink': r'chocolate bar|powder|formula|soya|soy|coffee mate|biscuit|cookie|cake|bread|caramel|egg|pudding|bubbly|silk|nido|nan\b|chocolate$|cream\b|rusk|cereal',
           'yogurt or curd': r'cream|avocado|dressing|mix\b|mustard|lemon|houmous|hummus|rice|bean|sauce|marinade|coated|raisin|yakult|bar\b',
           'soft drink or juice': r'gum|powder|cocoa|kakao|coffee|soja|soup|kefir|ice cream|dessert|macchiato|jelly',
           'protein powder': r'bar\b|drink|shake|cookie|crisp|chip|mix\b.*seed|seed|core power|up ?& ?go|oat|cereal|water|granola|peanut|butter|bread|wrap|yog|milk|snack|puff|bite|chocolate|wafer',
           'bar': r'bar-b|barb|bars? of|ice cream|klondike|fudge bars?$',
           'ice cream': r'cone\b.*wafer|mix\b|topping|sauce|soda|shake|flavou?red (?:biscuit|cookie)|cookie',
           'cereal or oats': r'bread|porridge pot|ready to eat|overnight|drink|milk|cream|bar\b|cookie|biscuit|seed',
           'chocolate': r'milk$|pudding|mousse|drink|gums?\b|lollipop|skittles|cream\b|dessert|yog|shake|protein|sauce|spread|syrup|fudge|cereal|granola|oat|biscuit|cookie|cake|ice',
           'spice': r'milk|salt|season|curry|noodle|chips|peanut|oats|makhana|ready|mix\b.*veg'}
NOTKIND = {k: re.compile(v, re.I) for k, v in NOTKIND.items()}
MGCAP = dict(na=40000, kk=6000, ca=4000, fe=120, mg=900, zn=60, ph=3000, ch=1500, va=8000, vc=2500, vd=120, ve=200, vk=2000, b1=40, b2=40, b3=300, b6=40, fo=4000)
OKERR = re.compile(r'salt-does-not-match-sodium|mutually-exclusive|ingredients-single|missing-serving-size|categories|labels|countries|brands|quantity|packaging-(?!as-sold)|nova|ecoscore|origins|allergens|serving-(?!energy)', re.I)


def off_row(r):
    raw = r['name'] or r['generic']
    n = title(raw)
    ctry = {x.strip() for x in r['countries'].split(',')}
    india, scans = 'India' in ctry, int(fl(r['scans']) or 0)
    if not india and not (ctry & ENG):
        return no('packaged: not sold in India or an English-speaking market', raw)
    lat = sum(ch.isascii() and ch.isalpha() for ch in n)
    if lat < 3 or lat < .7 * sum(ch.isalpha() for ch in n) or len(n) > 64 or len(n) < 3:
        return no('packaged: no readable English name', raw)
    if not india and (NOTENG.search(n) or re.search(r'[À-ÿ]', n)):
        return no('packaged: name in another language', raw)
    if re.fullmatch(r'(?i)(test|product|unknown|food|snack|none|na|n/a|item|chocolate|biscuit|milk|\W|\d)+', n):
        return no('packaged: no real name', raw)
    v = {c: fl(r[c]) for c in ('k', 'p', 'c', 'f', 'fi', 'su', 'sf', 'pol', 'alc')}
    if any(v[x] is None for x in 'kpcf'):
        return no('packaged: incomplete', raw)
    for x in ('fi', 'su', 'sf', 'pol', 'alc'):
        v[x] = v[x] or 0
    if v['alc'] and v['alc'] < 15:
        v['alc'] *= .789       # given in % by volume
    kj = fl(r['kj']) or fl(r['e'])
    if kj and v['k'] and abs(kj / 4.184 - v['k']) > max(.08 * v['k'], 8):
        return no('packaged: kcal and kJ disagree', raw)
    er = [x for x in r['errors'].split(',') if x and not OKERR.search(x)]
    if er:
        return no('packaged: flagged by the database', raw)
    if not physical(v, raw):
        return None
    if not energy_ok(v):
        return no('packaged: energy does not follow from the macros', raw)
    hay = ' '.join((r['cats'], r['pnns'], n)).lower()
    byname, bycat = next((x for x in KIND if x[1].search(n) and not (x[0] in NOTKIND and NOTKIND[x[0]].search(n))), None), next((x for x in KIND if x[1].search(r['cats'].lower() + ' ' + r['pnns'].lower()) and not (x[0] in NOTKIND and NOTKIND[x[0]].search(n))), None)
    dry = v['p'] + v['c'] + v['f'] + v['fi']
    fg, bad, kind = '', None, None
    for cand in ([bycat, byname] if bycat is not byname else [bycat]):
        if not cand:
            continue
        nm, rx, lo, hi, mind, fg = cand
        if nm == 'milk or milk drink' and re.search(r'powder|whitener|creamer|condensed|horlicks|bournvita|boost|complan|protinex', hay):
            nm, lo, hi, mind = 'milk powder', 280, 560, 55
        if nm == 'soft drink or juice' and re.search(r'powder|concentrate|mix\b|tang\b|sachet|glucose|electrolyte|instant|syrup|squash|cordial', hay):
            nm, lo, hi, mind = 'drink powder', 0, 410, 0
        if not (lo <= v['k'] <= hi) or dry < mind:
            if re.search(r'sugar.?free|zero|\blite\b|light|diet|stevia|low.?cal|keto|drink|ready|cooked|fresh|soup|filled|mousse|pudding|dessert|yog', hay) and v['k'] <= hi:
                pass
            else:
                bad = nm
                continue
        kind, bad = cand, None
        break
    if bad:
        return no('packaged: outside what this kind of food can be (' + bad + ')', raw)
    if not kind:
        fg = ''
    for c, lo, hi, skip in MADE.get(kind[0], ()) if kind else ():
        if not (lo <= v[c] <= hi) and not skip.search(n + ' ' + r['generic']):
            return no('packaged: ' + dict(p='protein', c='carbohydrate', f='fat')[c] + ' that ' + kind[0] + ' cannot have', raw)
    if not kind and v['k'] < 1 and not re.search(r'water|tea|coffee|zero|diet|salt|sweetener', hay):
        return no('packaged: zero calories without a reason', raw)
    # vitamins and minerals: grams to mg or micrograms; an impossible one is left out, the food stays
    for c in ('na', 'kk', 'ca', 'fe', 'mg', 'zn', 'ph', 'ch', 'va', 'vc', 'vd', 've', 'vk', 'b1', 'b2', 'b3', 'b6', 'fo'):
        x = fl(r[c])
        if x is None or x <= 0:
            continue
        x *= 1e6 if c in ('va', 'vd', 'vk', 'fo') else 1e3
        if x <= MGCAP[c]:
            v[c] = x
    if 'salt-does-not-match-sodium' in r['errors'] or v.get('na', 0) > (40000 if re.search(r'salt|season|masala|bouillon|stock cube|soy sauce|spice', hay) else 9000 if kind and kind[0] in ('sauce or ketchup', 'pickle', 'spice') else 2600 if not (kind and kind[0] in ('cereal or oats', 'milk or milk drink', 'yogurt or curd', 'soft drink or juice', 'bar', 'protein powder', 'chocolate', 'nut butter')) else 1300):
        v.pop('na', None)      # a slip of a factor of 2.5 or 1000 on the label form: the sodium is left out, the food stays
    if v.get('na', 0) > 60 and re.fullmatch(r"(?i)[a-z' %-]*\b(?:rolled|white|jumbo|steel.?cut|porridge|whole ?grain|plain|100%|basmati|brown|raw|wheat|instant|organic|quick)?\s*(?:oats|rice|atta|flour|dals?|almonds|cashews|walnuts|lentils|besan|suji|rava|poha|daliya|milk powder)\b[a-z ]*", n) and not re.search(r'masala|salt|roast|flavou?r|pepper|spic|crisp|papad|self|cake', hay):
        v.pop('na', None)
    b = brand((r['brands'] or '').split(',')[0])
    if b and n.lower().startswith(b.lower() + ' ') and re.search(r'[A-Za-z]{3}', n[len(b):]) and len(n) > len(b) + 4:
        n = n[len(b):].strip(' -,:')
        n = n[:1].upper() + n[1:]
    if len(re.sub(r'[^A-Za-z0-9]', '', b)) < 2:
        return no('packaged: no brand', raw)
    pq, sq = fl(r['pq']), fl(r['sq'])
    if pq and 8 <= pq <= 130 and (not sq or sq >= .6 * pq or pq <= 60):
        u, g = 'pack', round(pq)
    elif sq and 3 <= sq <= 400:
        u, g = 'serving', round(sq)
    else:
        u, g = 'serving', 200 if kind and kind[0] in ('soft drink or juice', 'milk or milk drink') else 30 if kind and kind[4] >= 70 else 100
    if kind and kind[0] == 'oil':
        u, g = 'tbsp', 14
    if fg == 's' and v['su'] < (3 if kind[0] == 'soft drink or juice' else 8) and v['k'] < 250:
        fg = ''
    if 's' not in fg and v['su'] >= 30 and v['k'] > 200 and v['p'] < 15 and not re.search(r'dried fruit|dates|raisin|prune|apricot|fig|powder|supplement|sauce|ketchup|fruit bar', hay):
        fg = 's' + fg
    pop = min(9, (3 if india else 1) + round(math.log10(scans + 1) * 2))
    return dict(n=n, b=b, u=u, g=g, fl=fg, src='p', pop=pop, v=v, scans=scans, india=india, mod=int(fl(r['modified']) or 0))


def rows_off(path):
    groups = collections.defaultdict(list)
    with open(path, encoding='utf-8', errors='replace') as fh:
        for line in fh:
            t = line.rstrip('\n').split('\t')
            if len(t) != len(OFF_COLS):
                drop['packaged: broken line'] += 1
                continue
            o = off_row(dict(zip(OFF_COLS, t)))
            if o:
                groups[re.sub(r'[^a-z0-9]', '', (o['b'] + o['n']).lower())].append(o)
    out = []
    for g in groups.values():
        g.sort(key=lambda o: (-o['scans'], -o['mod']))
        o = g[0]
        if len(g) >= 3:                           # copies vote: keep the one closest to the middle
            mid = sorted(x['v']['k'] for x in g)[len(g) // 2]
            near = [x for x in g if abs(x['v']['k'] - mid) <= max(.08 * mid, 8)]
            if len(near) < len(g) / 2:
                no('packaged: copies of the product disagree', o['n']); continue
            o = near[0]
        elif len(g) == 2 and abs(g[0]['v']['k'] - g[1]['v']['k']) > max(.15 * g[0]['v']['k'], 15) and g[0]['scans'] < 3 * max(1, g[1]['scans']):
            no('packaged: copies of the product disagree', o['n']); continue
        drop['packaged: same product under another barcode'] += len(g) - 1
        if not o['india'] and o['scans'] < 10:
            continue
        out.append(o)
    # the same product under another spelling of the brand: same name, same numbers
    out.sort(key=lambda o: (-o['pop'], -o['scans']))
    seen, one = set(), []
    for o in out:
        k = (re.sub(r'[^a-z0-9]', '', o['n'].lower()), round(o['v']['k']), round(o['v']['p'], 1), round(o['v']['c'], 1), round(o['v']['f'], 1))
        if k in seen:
            drop['packaged: same product under another barcode'] += 1
            continue
        seen.add(k)
        one.append(o)
    return one


# ---------------------------------------------------------------- writing
def num(x, d):
    s = f'{x:.{d}f}'
    if '.' in s:
        s = s.rstrip('0').rstrip('.')
    if s in ('-0', ''):
        s = '0'
    return s[1:] if s.startswith('0.') else s


def line(o):
    vals = [num(o['v'].get(c) or 0, DEC[c]) for c in COLS]
    while len(vals) > 4 and vals[-1] == '0':
        vals.pop()
    g = o['g']
    v, fi = o['v'], o['v'].get('fi') or 0
    base = 4 * v['p'] + 9 * v['f']
    if min(abs(v['k'] - x) for x in (base + 4 * v['c'], base + 4 * v['c'] + 2 * fi, base + 4 * max(0, v['c'] - fi), base + 4 * max(0, v['c'] - fi) + 2 * fi)) > max(.2 * v['k'], 18):
        o['fl'] += 'e'
    return '|'.join((o['n'], o['b'], o['u'], num(g, 1), o['src'] + str(o['pop']) + o['fl'], ','.join('' if x == '0' else x for x in vals)))


def main():
    a = argparse.ArgumentParser()
    for x in ('fndds', 'sr', 'off'):
        a.add_argument('--' + x, required=True)
    here = os.path.dirname(os.path.abspath(__file__))
    a.add_argument('--out', default=os.path.join(here, '..', '..', 'js', 'foods-world.js'))
    a.add_argument('--report', default=os.path.join(here, 'WORLD.md'))
    a = a.parse_args()
    dishes = rows_fndds(a.fndds)
    seen, d2 = set(), []
    for o in dishes:
        if o['n'].lower() in seen:
            no('survey: same name twice', o['n']); continue
        seen.add(o['n'].lower()); d2.append(o)
    raw = rows_sr(a.sr, seen)
    packs = rows_off(a.off)
    packs.sort(key=lambda o: (o['b'].lower(), o['n'].lower()))
    allr = sorted(d2, key=lambda o: o['n'].lower()) + sorted(raw, key=lambda o: (o['b'].lower(), o['n'].lower())) + packs
    lines, keys = [], set()
    for o in allr:
        k = (o['n'].lower(), o['b'].lower())
        if k in keys:
            continue
        keys.add(k); lines.append(line(o))
    txt = '\n'.join(lines)
    assert '`' not in txt and '${' not in txt and '\\' not in txt
    head = ('/* foods-world.js: GENERATED by prototype/tools/nutrition/build_world.py. Do not edit by hand. Loaded only when a food is searched for.\n'
            '   Dishes and ingredients: U.S. Department of Agriculture, Agricultural Research Service, FoodData Central (FNDDS 2024-10-31, SR Legacy 2018-04), public domain (CC0 1.0).\n'
            '   Packaged foods: (c) Open Food Facts contributors, https://world.openfoodfacts.org, made available under the Open Database License 1.0, https://opendatacommons.org/licenses/odbl/1-0/.\n'
            '   One line per food: name | brand | unit | grams in one unit | source, popularity, flags | values per 100 g in the order of HS.NUT_COLS (empty = 0). */\n')
    with open(a.out, 'w', encoding='utf-8') as fh:
        fh.write(head + '(window.HS=window.HS||{}).WORLD_RAW=`' + txt + '`;\nif(window.HS.worldReady)window.HS.worldReady();\n')
    kinds = collections.Counter(o['src'] for o in allr)
    india = sum(1 for o in packs if o['india'])
    rep = ['# World foods: what is in js/foods-world.js', '', 'Written by `build_world.py`; do not edit by hand.', '',
           f'* Dishes (USDA survey foods, FNDDS 2024-10-31): **{kinds["f"]:,}**', f'* Ingredients and restaurant food (USDA SR Legacy 2018-04): **{kinds["r"]:,}**',
           f'* Packaged foods (Open Food Facts): **{kinds["p"]:,}**, of them sold in India **{india:,}**', f'* Together **{len(lines):,}** foods, {os.path.getsize(a.out)/1e6:.2f} MB', '',
           '## Left out, and why', '', '| Reason | Rows | For example |', '|---|---:|---|']
    for k, n in sorted(drop.items(), key=lambda x: -x[1]):
        rep.append(f'| {k} | {n:,} | {"; ".join(x.replace("|", "/") for x in why[k][:3])} |')
    with open(a.report, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(rep) + '\n')
    print('\n'.join(rep[4:9]))
    for k, n in sorted(drop.items(), key=lambda x: -x[1]):
        print(f'{n:7d}  {k}: ' + ' ; '.join(why[k][:4]))


if __name__ == '__main__':
    main()
