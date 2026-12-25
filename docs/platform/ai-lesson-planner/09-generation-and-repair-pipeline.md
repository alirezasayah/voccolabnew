# 09 Generation and repair

Rules: generate only from source content; never invent an answer key, role card or hidden information (missing -> `needs_content`, status needs_review); never use a planned or prototype-only capability on the server runtime (gap instead); unsupported steps are kept as teacher-led stages with `unsupported` trace and a gap.
Repair loop (`auditAndRepair`, max 3 attempts): rebuild missing traces, default a missing duration, renumber stages, mark all-optional stages optional, align a task's mode to the supported variant or convert the stage to teacher-led with a gap. It does not rewrite content. Tested on deliberately corrupted lessons (>= 3 repairs, result not "failed", traces complete) and an unrepairable corruption stays "failed".
