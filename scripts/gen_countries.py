import csv, sys, json
src, out = sys.argv[1], sys.argv[2]
ISO2 = dict(ARG='AR',AUS='AU',AZE='AZ',BHR='BH',BRA='BR',GBR='GB',CAN='CA',CHL='CL',CHN='CN',COL='CO',CRI='CR',CZE='CZ',DNK='DK',EGY='EG',GTM='GT',HND='HN',HKG='HK',HUN='HU',IND='IN',IDN='ID',ISR='IL',JPN='JP',JOR='JO',KWT='KW',LBN='LB',MYS='MY',MEX='MX',MDA='MD',NZL='NZ',NIC='NI',NOR='NO',OMN='OM',PAK='PK',PER='PE',PHL='PH',POL='PL',QAT='QA',ROU='RO',SAU='SA',SGP='SG',ZAF='ZA',KOR='KR',SWE='SE',CHE='CH',TWN='TW',THA='TH',TUR='TR',UKR='UA',ARE='AE',USA='US',URY='UY',VEN='VE',VNM='VN')
rows=[r for r in csv.DictReader(open(src)) if r['date']=='2026-07-01' and r['iso_a3']!='EUZ']
assert len(rows)==53, len(rows)
lines=[]
for r in rows:
    i2=ISO2[r['iso_a3']]
    flag=''.join(chr(0x1F1E6+ord(c)-65) for c in i2)
    lines.append("  { code: %s, name: %s, flag: %s, currency: %s, localPrice: %s, usdPrice: %s },"%(
        json.dumps(r['iso_a3']),json.dumps(r['name']),json.dumps(flag, ensure_ascii=False),json.dumps(r['currency_code']),
        repr(float(r['local_price'])).rstrip('0').rstrip('.') if '.' in r['local_price'] else r['local_price'],
        round(float(r['dollar_price']),2)))
open(out,'w').write("""// AUTO-GENERATED from The Economist Big Mac Index (MIT licence),
// https://github.com/TheEconomist/big-mac-data — output-data/big-mac-raw-index.csv
// Data date: 2026-07-01. Regenerate with scripts/gen_countries.py when new data is published.

export type Country = {
  code: string;
  name: string;
  flag: string;
  currency: string;
  localPrice: number;
  usdPrice: number;
};

export const DATA_DATE = '2026-07-01';

export const COUNTRIES: readonly Country[] = [
%s
];
"""%'\n'.join(lines))
