#!/usr/bin/env python3
"""Compare two schema-fingerprint.sql outputs. Usage: compare-fingerprint.py production.json rebuilt.json"""
import json,sys
def load(p):
    d=json.load(open(p))
    if isinstance(d,list) and d and isinstance(d[0],dict): d=d[0]['json_agg']
    return {(k,n):h for k,n,h in d}
a=load(sys.argv[1]); b=load(sys.argv[2])
only_a=sorted(set(a)-set(b)); only_b=sorted(set(b)-set(a)); diff=sorted(k for k in set(a)&set(b) if a[k]!=b[k])
print('prod',len(a),'rebuilt',len(b),'match',sum(1 for k in set(a)&set(b) if a[k]==b[k]))
print('only prod',len(only_a),only_a[:30]); print('only rebuilt',len(only_b),only_b[:30]); print('differ',len(diff)); 
for k in diff: print('  ',k)
