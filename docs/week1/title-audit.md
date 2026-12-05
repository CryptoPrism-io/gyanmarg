# Title audit: lessons and levels that mirror one book

Week 1 readiness, 5 December 2026. House rule: books are inspiration only, and no lesson is presented as a summary of a named book.

## Method

Scope: every level `title:` and lesson `title:` in `app/src/data/pathways/*.ts` (76 modules, 5,397 lessons, including the 4 hidden modules). Lesson bodies were not edited.

1. Machine pass over the titles index. A title was a candidate if it contained a book title, alias or author from `scripts/book-authors.json` or a module's `books` list, or matched one of: `chapter`, `summary`, `lessons from`, `takeaways`, `book`, `(…)`, `according to`, `by <Name>`, `author`. That gave 427 hits.
2. A second pass for well-known book titles and chapter headings not in those lists (48 Laws of Power, The 4-Hour Workweek, Show Your Work, The Like Switch, Words That Work, the Atomic Habits laws, the Deep Work rules, the Never Split the Difference chapters).
3. Each remaining candidate was read by hand, with the lesson overview, and judged with this rule:
   - **Rename** when the title is a modern book's title used as the lesson's subject, names an author in brackets as the source, or copies a book's chapter or part heading (especially in the book's order).
   - **Keep** when the title names a classical or primary text that is itself the subject of study (Bhagavad Gita, Yoga Sutras, Meditations, Tao Te Ching), a historical thinker's ideas, a person's named idea without a book title (Munger's mental models, Soros's reflexivity), or a method whose name is now in general use (Getting Things Done, Deep Work, Nonviolent Communication, SPIN, antifragility).

Excluded as noise after reading (no book reference in context): 58 bracketed acronyms (CAC, DCF, XSS, IaC…), and generic words that happen to be book titles: Models (48), Mindset (38), Influence (29), Complexity (26), Story (15), Body Language (10), Aristotle (10), Ramayana / Mahabharata / Upanishads as module subjects (25), Technical Analysis (9), Social Intelligence (8), Prakriti (8), Sacred Geometry (7), Difficult Conversations (7), Cosmos (7), Noise (5), Peak (4), Sprint (3), Known (3), Temple Architecture, Vastu Shastra, Sound Synthesis, The Golden Ratio (2 each or fewer), plus `author` in "Authority" and `by` in "Learning by Teaching".

Limit: a chapter-mirroring title that uses neither a known book name nor a known chapter heading would not be found by this method.

## Renamed (40)

| id | Old title | New title | Why |
|----|-----------|-----------|-----|
| pd-level5 | Level 5: Values & The Subtle Art | Level 5: Values & What to Care About | Names Manson's book |
| mm-values-003 | The Subtle Art of Not Trying | The Backwards Law - Why Chasing Happiness Backfires | Play on the book title; overview is the backwards law |
| mm-eq-001 | The Five Components of EQ (Goleman) | The Five Components of EQ | Author in brackets as source |
| mm-habits-004 | Make It Obvious - The Power of Environment Design | Environment Design - Putting Good Habits in Plain Sight | Atomic Habits 1st Law heading |
| mm-habits-005 | Make It Attractive - Temptation Bundling | Temptation Bundling - Pairing Needs with Wants | Atomic Habits 2nd Law heading |
| mm-habits-006 | Make It Easy - The Two-Minute Rule | The Two-Minute Rule - Lowering the Friction to Start | Atomic Habits 3rd Law heading |
| mm-habits-007 | Make It Satisfying - The Power of Immediate Rewards | Immediate Rewards - Why Habits Need Instant Satisfaction | Atomic Habits 4th Law heading |
| mm-dw-006 | Embracing Boredom - Training Your Focus Muscle | Boredom Tolerance - Training Your Focus Muscle | Deep Work Rule #2 heading |
| mm-dw-010 | Quitting Social Media - The Network Effect Trap | The Cost of Social Media - The Network Effect Trap | Deep Work Rule #3 heading |
| mm-dw-011 | Drain the Shallows - Scheduling Every Minute | Minimizing Shallow Work - Scheduling Every Minute | Deep Work Rule #4 heading |
| ai-level2 | Level 2: AI 2041 - Future Scenarios | Level 2: Future Scenarios for AI | Names the book |
| ai-2041-intro | Ten Visions for Our Future | AI's Impact Across Ten Domains | The book's subtitle |
| bill-001 | Ray Dalio's Principles | Ray Dalio's Decision-Making System | "Principles" is the book title |
| wb-biz-011 | The 4-Hour Workweek Principles | Lifestyle Design: Time, Automation and Freedom | Book title |
| life-exp-014 | The Four-Hour Workweek Principles | Lifestyle Design: Ideas Worth Adapting | Book title |
| neg-intro | Never Split the Difference | What an FBI Hostage Negotiator Learned | Book title |
| neg-level2 | Level 2: Words That Work | Level 2: The Language of Persuasion | Luntz's book title (the level's first lesson is on Luntz) |
| neg-fbi-005 | Finding Black Swans | Uncovering the Unknown Unknowns | Never Split the Difference ch. 10 "Find the Black Swan" |
| neg-fbi-006 | Bending Reality with Loss Aversion | Loss Aversion at the Table | Ch. 7 "Bend Their Reality" |
| neg-fbi-008 | Guaranteeing Execution | Making Sure the Deal Gets Done | Ch. 8 "Guarantee Execution" |
| dp-power-002 | The 48 Laws Overview - Key Principles | Key Principles of Power - An Overview | Book title |
| dp-power-003 | Conceal Your Intentions | Strategic Discretion About Your Goals | 48 Laws, Law 3 verbatim |
| dp-power-004 | Always Say Less Than Necessary | Verbal Economy - The Power of Saying Less | Law 4 verbatim |
| dp-power-005 | Guard Your Reputation | Reputation as the Cornerstone of Power | Law 5 heading |
| dp-power-006 | Make Others Come to You | Becoming the Sought-After Party | Law 8 heading |
| dp-power-007 | Win Through Actions, Not Argument | Demonstration Over Debate | Law 9 heading |
| dp-power-008 | Learn to Keep People Dependent | Becoming Indispensable | Law 11 heading |
| dp-power-009 | Use Selective Honesty | Well-Timed Candor | Law 12 heading |
| dp-power-010 | Know Who You're Dealing With | Reading People Before You Act | Law 19 heading |
| dt-002 | The Design of Everyday Things | Good Design in Everyday Objects | Norman's book title |
| sm-022 | Alex Hormozi's $100M Leads Framework | Lead Generation: Warm, Cold and Paid Channels | Author plus book title |
| sm-037 | The Challenger Sale: Teaching for Differentiation | Challenger Selling: Teaching for Differentiation | Book title; method name kept |
| startup-013 | The Mom Test | Honest Customer Conversations | Book title (hidden module) |
| startup-017 | The Lean Startup Principles | Lean Startup Principles | Book title; method name kept (hidden module) |
| ent-018 | The Mom Test: How to Talk to Customers | Honest Customer Conversations: Three Rules | Book title and subtitle |
| ent-029 | Zero to One Thinking | Creating New Markets Instead of Competing | Thiel's book title |
| gt-008 | Thinking Strategically: Your Game Theory Toolkit | Your Game Theory Toolkit | Dixit and Nalebuff's book title |
| par-018 | How to Talk So Kids Will Listen | Communication That Turns Battles into Cooperation | Faber and Mazlish's book title |
| pb-007 | Show Your Work: Building in Public | Building in Public: Sharing Your Process | Kleon's book title |
| si-035 | Building Rapport: The Like Switch | Building Rapport: The Science of Being Liked | Schafer's book title |

## Kept

| id | Title | Reason |
|----|-------|--------|
| pd-level2 | Level 2: Deep Work Mastery | "Deep work" used as a general term |
| mm-dw-001 | Deep Work vs Shallow Work - The Distinction | General term |
| mm-dw-002 | The Deep Work Hypothesis - Why It Matters Now | Concept, not a chapter heading |
| mm-dw-003 | The Four Philosophies of Deep Work | Concept (monastic, bimodal…) |
| mm-dw-009 | The 4DX Framework for Deep Work | Method name |
| mlearn-level5, mlearn-033, -036, -039, -040 | Focus & Deep Work and its lessons | General term |
| prod-005, prod-023, prod-level7, prod-049, -050, -053, -055, -056 | Deep Work lessons in Productivity Systems | General term |
| epic-015 | Shabari's Berries: What Devotion Teaches About Deep Work | General term |
| mm-prod-009 | The Two-Minute Rule (GTD Version) | Method name |
| prod-002, prod-level2, prod-009 | Getting Things Done … | Method name (GTD) |
| life-exp-016 | Introduction to Essentialism | Name of a practice |
| prod-074 | The Power of Essentialism: Less But Better | Name of a practice |
| mlearn-002 | Ultralearning: The Aggressive Pursuit of Mastery | Method name |
| mlearn-046 | T-Shaped Knowledge & Ultralearning | Method name |
| bill-003 | Charlie Munger's Mental Models | Person's named ideas, no book title |
| bill-007 | Naval Ravikant on Wealth Creation | Person's ideas |
| bill-008 | Nassim Taleb's Antifragility | Person's concept |
| bill-009 | George Soros: The Theory of Reflexivity | Person's concept |
| macro-074 | Ray Dalio's Economic Machine Framework | Person's model, no book title |
| risk-050 | Nassim Taleb's Framework: Mediocristan vs. Extremistan | Person's concept |
| strat-076, risk-056, risk-078 | … Antifragile … | Concept |
| sm-006 | Daniel Pink's ABCs of Selling | Person's framework, no book title |
| sm-026 | SPIN Selling: The Question Framework | Method name |
| sm-044 | Chris Voss: Tactical Empathy for Objections | Person's technique |
| net-060 | Creating Belonging: Priya Parker's Framework | Person's framework, no book title |
| rel-018, cr-042, da-058 | Nonviolent Communication … | Method name |
| par-010 | Emotion Coaching: The Gottman Method | Method name |
| eq-027, par-036 | Grit … | General term |
| strat-014 | Beyond Competition: Blue Oceans and Strategic Groups | Concept |
| mm-010 | Critical Mass: The Tipping Point | General term |
| cr-068 | Nudge Theory and Choice Architecture | Theory name |
| ws-002, cr-018, sm-034, myth-level2 | The Hero's Journey … | General term |
| myth-002 | Joseph Campbell and Comparative Mythology | Historical scholar's ideas |
| stoic-067 | Ryan Holiday and the Daily Stoic Movement | About a modern movement, not a book summary |
| mm-048 | The Data Detective Case: A Quantitative Challenge | A worked challenge; not about Harford's book |
| brain-023 | Flow State: Engineering Peak Performance | General term |
| bruce-striking | Striking Thoughts for Daily Living | The module's own subject's writings (Bruce Lee) |
| stoic-003, stoic-level5, stoic-038 | Marcus Aurelius … | Historical philosopher |
| stoic-004, stoic-level4, stoic-031, stoic-032 | Seneca … | Historical philosopher |
| stoic-033 | The Meditations — A Window into the Mind of a Philosopher King | Classical primary text |
| stoic-009 | Deep Dive: The Enchiridion (Handbook) | Classical primary text |
| stoic-020 | Living According to Nature | Stoic doctrine |
| east-009 | Lao Tzu and the Tao Te Ching | Classical primary text |
| east-033 | Confucius and the Analects | Classical primary text |
| east-049, spirit-007 | The Yoga Sutras … | Classical primary text |
| vedic-level5, vedic-033 | Yoga Sutras of Patanjali / Patanjali … | Classical primary text |
| vedic-034 | The Four Chapters: A Map of the Spiritual Journey | The Yoga Sutras' four padas |
| vedic-level3, epic-063 | The Bhagavad Gita … | Classical primary text |
| vedic-015, vedic-016, upan-009 | Katha / Isha Upanishad … | Classical primary text |
| vedic-065 | Swami Vivekananda and the Parliament of Religions | Historical figure |
| vedic-068 | Paramahansa Yogananda and Autobiography of a Yogi | Historical figure and his own book |
| shiva-004, shiv-006 | The Shiva Sutras … | Classical primary text |
| shiva-008, shiv-level7 | Vijnana Bhairava … 112 Meditations | Classical primary text |
| yoga-level6, yoga-041 | Hatha Yoga Pradipika … | Classical primary text |
| myth-043 | The Book of the Dead: Navigating the Afterlife | Ancient text |
| epic-073 | The Book of Peace | Mahabharata's Shanti Parva |
| gita-080 | Your Next Chapter: Living the Gita | "Chapter" as a figure of speech |
| sans-level2, sans-009 | … Sanskrit Grammar … | Subject, not the book |
| strat-042 | Sun Tzu's Principles Applied | Historical thinker |
| wphil-010 | Plato's Theory of Forms | Historical philosopher |
| phys-002, math-060 | Newton's Laws / Gödel's Incompleteness | Historical science |
| bio-029 | Tracing the Migrations of Homo Sapiens | Species name, not the book |
| gt-010 | The Iterated Prisoner's Dilemma: When the Game Repeats | "The Game" is incidental |
| par-011 | Co-Regulation: Your Calm is Contagious | "Contagious" is incidental |
| pb-068 | Book Publishing Strategy | About publishing, no named book |
| startup-062, cr-032, modhist-068, lead-055, epic-031 | Lessons from … | Lessons from events or people, not from a book |
| ayur-074, par-041 | What Science / the Research Says | No named book |

## Not changed, worth a later look

- Several lesson **bodies** behind renamed titles still read as a summary of one book (for example `neg-intro`, `dp-power-002` to `dp-power-010`, `wb-biz-011`, `life-exp-014`, `ent-018`, `par-018`, `pb-007`, `si-035`, `ai-2041-intro`). This pass changed titles only.
- Level descriptions were out of scope; `pd-level1`'s description still says "the science of atomic habits".
