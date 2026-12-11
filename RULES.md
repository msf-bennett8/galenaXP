# Golden Rules (locked):

1. No edits without 100% context. If a file is missing, I stop and ask — no guessing.

2. No mistakes. Every change is exact, anchored, and verifiable; no approximations.

3. Industry-best, modern, future-proof, secure, scalable — and aligned with the existing Galena architecture/stack. Only improve it, never regress it.

4. No trimming. Never delete or weaken existing behavior/logic; only enhance toward the industry-best bar. changes should not be quick fixes, but industry best fixes as by rule 3. 

5. Every decision question resolves in favor of Rule 3 (best-practice, security, scalability, stack alignment).

6. No confusing or ambiguous instructions. Every fix is stated as exact, unambiguous, copy-paste-ready — file path, anchor, before/after, verbatim. No "find X / replace Y / keep Z" shorthand without showing the full resulting file or full exact line.

7. Range	Target	Layout behavior - screen end to end no spaces on left side or right.
< 480px	Small phones	Stacked, smaller text, tighter padding
480–640px	Large phones	Same as above, slightly larger text
640–768px	Small tablets	2-column forms, larger text
768–1024px	Tablets	Full nav, 2-column layout
1024–1280px	Small laptops	3-column cards, full sidebar
1280–1536px	Standard laptops	max-width container
1536–1920px	Large monitors	max-width container
1920–2560px	Ultrawide	max-w-[1920px] + padding, content not stretched
> 2560px	TV/4K	Container capped or proportionally scaled
Use @container queries + fluid typography (text-fluid-xs to text-fluid-3xl) + fluid spacing (space-fluid-*). 