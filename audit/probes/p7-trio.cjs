const { boot, rep } = require('./_h.cjs');
(async () => { const { page: P, close } = await boot(8178);
 const r = await P.evaluate(() => { const out = {}; for (const f of ['infogap', 'roleplay']) { const a = clone(LIB.find(x => x.fmt == f)); a.mode = 'group'; pmOf(a); a.pm.group.by = 'size'; a.pm.group.size = 3; mkSession(a, null, false); [1, 2, 3].forEach(i => { const d = addDev(); d.pid = joinPart('L' + i); }); startSession(); nextStage(); out[f] = S.groups.map(g => Object.values(g.roles).join('')); } return out; });
 rep('E1b trio roles', 'High', 'roles per group: ' + JSON.stringify(r), 'two learners get role A (identical private info/role) in groups of 3; no validation or warning'); await close(); })();
