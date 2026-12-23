const { boot, rep } = require('./_h.cjs');
(async () => { const { page: P, close, errs } = await boot(8174);
 const r = await P.evaluate(() => { const dk = DECKS[0]; const a = newAct('ex', 'interview'); a.title = 'Deck interview'; a.instr = 'x'; a.mode = 'group'; pmOf(a); a.pm.group.by='size'; a.pm.group.size=2; const c = capOf(a); c.deck.on = true; c.deck.id = dk.id; c.turn.on = true; a.c.setA[0].t = 'dummy';
   DECKS = DECKS.filter(d => d.id != dk.id); const out = {};
   try { mkSession(a, null, false); const ds = [addDev(), addDev()]; ds.forEach((d, i) => d.pid = joinPart('S' + i)); startSession(); nextStage(); out.stage = S.stage; out.groups = S.groups.length; out.html = ds.map(d => phoneHTML(d).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 220)); out.teacher = (typeof turnPanel == 'function') ? turnPanel().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200) : ''; } catch (e) { out.err = e.message + ' @ ' + (e.stack || '').split('\n')[1]; }
   return out; });
 rep('L7b launch with missing deck: what students/teacher see', 'High', r.err ? 'CRASH: ' + r.err : 'no error raised', JSON.stringify(r)); console.log('ERR', JSON.stringify(errs)); await close(); })();
