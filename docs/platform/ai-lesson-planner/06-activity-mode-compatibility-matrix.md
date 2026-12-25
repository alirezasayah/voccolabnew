# 06 Mode compatibility (from registry variants; regenerate rather than edit)

| Format | individual | pairwork | small_groups | whole_class |
|---|---|---|---|---|
| quiz | yes | - | - | yes (random/teacher selection per variant) |
| interview | - | yes | yes | yes (teacher_selected, random, volunteer) |
| questionnaire | yes | yes | yes | yes |
| find someone who | - | yes | yes | yes |
| info-gap | - | yes | yes | no |
| role-play | - | yes | yes | no |
| shared board | - | - | - | yes (shared class workspace) |
| match/build formats | yes | - | yes | no |
| describe & guess, discuss & decide | planned: none usable |
Exact cells come from `PM_SUP` in the prototype; run `node scripts/gen_registry.cjs` and read `variants[]`. The matcher refuses a format when the required mode is missing (test P5b: whole-class info-gap -> gap, not a silent downgrade).
