const { boot } = require('./_h.cjs');
(async () => { const { page: P, close } = await boot(8173);
 console.log(await P.evaluate(() => { const dk = DECKS[0]; const a = newAct('ex', 'interview'); a.title = 'Deck interview'; a.instr = 'x'; a.mode = 'group'; pmOf(a); const c = capOf(a); c.deck.on = true; c.deck.id = dk.id; c.turn.on = true; return JSON.stringify(actIssues(a)) + ' | deckActive=' + capActive(a,'deck') + ' turn=' + capActive(a,'turn'); }));
 await close(); })();
