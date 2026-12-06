# Takeaway fixes (6 Dec 2026)

A lesson's `keyTakeaway` is the end card's pull quote, the text of a full-quote share card and a line under Things to remember on /you. 48 lessons had a takeaway that belonged to another lesson, repeated an overview, was filler or was cut off. Each new takeaway is written from that lesson's own text (most bodies end in their own **Key Takeaway** line, which the field had lost when it shifted by one lesson). Nothing else in any lesson changed.

Found by `app/scripts/check-takeaways.mts`: 47 from the hook writers' list and 1 new (world-014). Two lessons on that list, macro-029 and prod-014, were read and left alone: their takeaways describe their own lessons.

Also added: a hook for crypto-013, which had none ("Bitcoin and Ethereum get congested and fees climb. Should a blockchain scale itself or build a layer on top?"). Every other hook of a changed lesson was reread and still fits.

Not fixed: 223 template takeaways ("Understanding X is crucial for success in Y.") in four Coming Soon modules (physics-engineering, startups-innovation, relationships-social, mathematics-patterns). The checker counts them as warnings.


## Macroeconomics

### macro-026: Measuring Inflation: CPI and Beyond

- Wrong: Copy of macro-025's overview (another lesson's subject)
- Was: Explore the fundamental concepts of inflation and deflation, understanding their impact on purchasing power and economic stability.
- Now: The Consumer Price Index tracks how the price of a weighted basket of goods and services changes over time. It is the main yardstick for inflation, but its fixed basket misses how people switch to cheaper goods and how products improve in quality.

### macro-027: The Drivers of Inflation: Demand-Pull vs. Cost-Push

- Wrong: Copy of macro-026's overview (another lesson's subject)
- Was: Learn how inflation is measured using key indicators like the Consumer Price Index (CPI) and understand the nuances and limitations of these metrics.
- Now: Demand-pull inflation comes from too much money chasing too few goods; cost-push inflation comes from rising production costs that businesses pass on to consumers. Both kinds of inflation raise prices, but each calls for a different policy response.

### macro-028: The Perilous Spiral: Wage-Price Dynamics and Hyperinflation

- Wrong: Copy of macro-027's overview (another lesson's subject)
- Was: Differentiate between demand-pull and cost-push inflation, understanding the distinct economic forces that drive each type of price increase.
- Now: In a wage-price spiral, rising prices push workers to demand higher wages, and higher wages push prices up again, a loop that is hard to break once people expect it. At the extreme, hyperinflation destroys confidence in a currency and can collapse an economy.

### macro-030: The Dangers of Deflation and Inflation Expectations

- Wrong: Copy of macro-029's overview (another lesson's subject)
- Was: Apply your knowledge of demand-pull and cost-push inflation to analyze various economic scenarios and predict their likely inflationary impact.
- Now: Deflation can do more harm than moderate inflation: people put off spending, firms cut back, and debts grow heavier in real terms, feeding a spiral that rate cuts struggle to stop. Stable inflation expectations, built on a central bank's credibility, help keep an economy steady.

### macro-031: Balancing the Scales: The Central Bank's Dilemma

- Wrong: Copy of macro-030's overview (another lesson's subject)
- Was: Understand why deflation can be more economically damaging than inflation and explore the critical role of inflation expectations and central bank credibility in economic stability.
- Now: Central banks aim for low, stable inflation, steering between the damage of high inflation and the trap of deflation. Every move is a trade-off: fighting inflation can cost jobs in the short run, and loose policy to boost growth can stoke inflation.

### macro-055: Reflection: The Future of Global Trade & Agreements

- Wrong: Copy of macro-054's overview (another lesson's subject)
- Was: Examine the tools of protectionism like tariffs and quotas, their economic consequences, and how global value chains complicate modern trade policy.
- Now: Decades of agreements and institutions like the WTO lowered trade barriers, but protectionism, global value chains, digital trade and climate concerns are now reshaping how the world trades.


## Productivity systems

### prod-010: GTD Phase 1: The Art of Capture

- Wrong: Copy of prod-009's overview (another lesson's subject)
- Was: Discover the foundational principles of Getting Things Done (GTD), a renowned productivity methodology by David Allen, designed to bring clarity and control to your work and life.
- Now: If it has your attention, get it out of your head and into a trusted inbox. Your working memory can hold only a few things, and an inbox works only if you trust it and empty it regularly.

### prod-011: GTD Phase 2: Clarifying What Things Mean

- Wrong: Copy of prod-010's overview, cut off mid-sentence ("into a trusted")
- Was: Learn the crucial first step of GTD: capturing everything that has your attention into a trusted 
- Now: Process your inbox one item at a time and ask whether each one is actionable. If not, trash it, file it as reference or put it on a Someday/Maybe list; if so, decide what done looks like and the very next physical action.

### prod-012: GTD Phase 3: Organizing Your World with Contexts

- Wrong: Copy of prod-011's overview (another lesson's subject)
- Was: Dive into the GTD Clarify phase, where you process captured items to determine their meaning, actionability, and the very next physical action required.
- Now: Organize what you have clarified into a projects list and next-action lists sorted by context, the tools, places or people a task needs, so wherever you are you see only what you can do there.

### prod-013: Exercise: Achieving Inbox Zero with GTD

- Wrong: Described prod-012's subject (organizing lists), not Inbox Zero
- Was: Effectively organizing clarified actions and projects using GTD's reference, project, and context lists ensures nothing falls through the cracks.
- Now: Inbox Zero means a clear mind, not just an empty inbox. Process email one message at a time: if it isn't actionable, delete or file it; if it is, do it now when it takes under two minutes, or delegate it, schedule it or put it on a next-action list.

### prod-015: Reflection: The Mind Like Water

- Wrong: Copy of prod-014's overview (another lesson's subject)
- Was: Uncover the immense power of the GTD Weekly Review, the essential practice for maintaining system integrity, gaining perspective, and ensuring your actions align with your goals.
- Now: Practised consistently, GTD leads to a mind like water: calm when nothing is happening, ready when something does. Keeping your commitments in a trusted system instead of your head lowers stress and frees attention for focus and new ideas.

### prod-016: Challenge: Engage Action - From Lists to Living

- Wrong: Copy of prod-015's overview (another lesson's subject)
- Was: Reflect on the transformative impact of the GTD methodology on mental clarity, stress reduction, and effective action, and consider common challenges and strategies for long-term success.
- Now: Engage is where you do the work. Choose what to do in the moment by four criteria in order: context, time available, energy available, then priority.


## Web development

### webdev-042: SQL Fundamentals: Structuring Data with Relational Databases

- Wrong: Same text as its own overview (a description, not a takeaway)
- Was: Dive into the fundamentals of SQL and the relational database model, learning how to structure, query, and manipulate data.
- Now: Relational databases store data in tables linked by primary and foreign keys, which cuts redundancy and protects integrity. SQL is the declarative language you use to define tables and to insert, read, update and delete their data.

### webdev-045: ORMs and Query Builders in Practice

- Wrong: Filler: "Understanding these concepts is essential for mastery."
- Was: Understanding these concepts is essential for mastery.
- Now: ORMs let you work with database tables as objects in your code, which saves boilerplate and often guards against SQL injection. Query builders are a lighter option: you still think in tables and columns but build queries with methods instead of strings.

### webdev-046: Database Design, Indexing & Performance

- Wrong: Same text as its own overview, and shared with webdev-047
- Was: Learn the principles of effective database design, including normalization, indexing strategies, and query optimization techniques for high performance.
- Now: Normalize your tables to cut redundancy and protect integrity, and denormalize only when read speed is worth the trade-off. Index the columns you filter, join and sort on, remembering that every index costs extra writes and storage.

### webdev-047: Reflection: Data Integrity, Scalability, and Migrations

- Wrong: Copy of webdev-046's overview, shared word for word with webdev-046
- Was: Learn the principles of effective database design, including normalization, indexing strategies, and query optimization techniques for high performance.
- Now: Storing data is not enough. Guard your data's integrity with constraints, plan early for growth through vertical or horizontal scaling, and change your schema through versioned migrations.

### webdev-048: Challenge: Building a Data Layer for a Web Application

- Wrong: Copy of webdev-047's overview (another lesson's subject)
- Was: Reflect on the crucial aspects of data management: ensuring integrity, planning for scalability, and managing database schema changes over time.
- Now: Designing a data layer means choosing the right database for each part of an app: relational where you need strong consistency and complex relationships, NoSQL where you need flexible schemas, high write throughput or caching.


## Western philosophy

### wphil-039: The Enduring Legacy of German Idealism

- Wrong: Copy of wphil-038's overview (another lesson's subject)
- Was: Dive into the complex and influential philosophy of G.W.F. Hegel, exploring his concept of the dialectic and the journey of consciousness in the *Phenomenology of Spirit*.
- Now: Kant put the active, structuring mind at the center of knowledge and morality, and Fichte, Schelling and Hegel built on him. Their ideas still shape ethics, political thought, existentialism and phenomenology, and the criticisms they drew opened new paths of their own.

### wphil-040: The Nature of Freedom: An Idealist Challenge

- Wrong: Copy of wphil-039's overview (another lesson's subject)
- Was: Reflect on the profound and multifaceted legacy of Kant and the German Idealists, examining their lasting influence on philosophy, science, and culture, as well as the criticisms they faced.
- Now: The German Idealists saw freedom in different ways: for Kant it is autonomy, acting from the moral law you give yourself through reason; for Fichte it is endless striving against limits; for Hegel it is Spirit realizing itself through mutual recognition in an ethical community.

### wphil-072: Challenge: The Future of Consciousness & Science

- Wrong: Copy of wphil-071's overview (another lesson's subject)
- Was: Reflect on the profound implications of the philosophy of mind and science for our understanding of ourselves and the world.
- Now: Whether a machine could be conscious, or have free will, depends on your view of mind: functionalism says the right functions are enough, while the hard problem asks whether the machine would feel anything at all.


## Biology and evolution

### bio-034: Food Webs and Energy Flow

- Wrong: Copy of bio-033's overview (another lesson's subject)
- Was: Explore the fundamental concepts of ecosystems, their components, and the science of ecology, understanding how life interacts with its environment.
- Now: Energy enters an ecosystem through producers and moves up through consumers along food chains and food webs. Only about 10% of the energy at one trophic level passes to the next, which limits how long food chains can be.

### bio-035: Nutrient Cycling: Carbon, Nitrogen, and Water

- Wrong: Copy of bio-034's overview (another lesson's subject)
- Was: Understand how energy moves through ecosystems via food chains and complex food webs, and the implications of energy transfer efficiency.
- Now: Unlike energy, which flows through an ecosystem and is lost as heat, nutrients are recycled. Carbon, nitrogen and water move again and again between living things and the air, water, soil and rock.

### bio-036: Biomes of the World

- Wrong: Copy of bio-035's overview (another lesson's subject)
- Was: Explore the vital biogeochemical cycles of carbon, nitrogen, and water, understanding how these essential nutrients move through living and non-living components of Earth.
- Now: A biome is a large region with a similar climate, plants and animals. Temperature and rainfall decide what can live in a biome, which is why the world divides into rainforests, deserts, grasslands, forests and distinct aquatic zones.

### bio-037: Keystone Species & Ecological Succession

- Wrong: Copy of bio-036's overview (another lesson's subject)
- Was: Discover the major terrestrial and aquatic biomes, understanding how climate and geography shape distinct ecological communities across the globe.
- Now: A keystone species has an effect on its ecosystem far larger than its numbers, and losing one can set off a trophic cascade. After a disturbance, communities rebuild over time through ecological succession.

### bio-038: Biodiversity and Ecosystem Services

- Wrong: Copy of bio-037's overview (another lesson's subject)
- Was: Investigate the critical roles of keystone species in maintaining ecosystem stability and the dynamic process of ecological succession after disturbances.
- Now: Biodiversity exists at three levels: genes, species and ecosystems. Higher biodiversity generally makes ecosystems more stable and resilient, and healthy ecosystems provide services that human well-being depends on.

### bio-039: Human Impact and Conservation

- Wrong: Copy of bio-038's overview (another lesson's subject)
- Was: Explore the concept of biodiversity, its various levels, and the invaluable services that healthy ecosystems provide to human well-being.
- Now: Habitat loss, pollution, climate change, overexploitation and invasive species are reshaping the planet's ecosystems, with habitat loss the leading cause of biodiversity loss. Protecting biodiversity calls for conservation and more sustainable ways of living.

### bio-040: Ecosystem Health & Resilience Challenge

- Wrong: Copy of bio-039's overview (another lesson's subject)
- Was: Reflect on the profound impacts human activities have on global ecosystems and consider the importance of conservation strategies for a sustainable future.
- Now: Real ecological problems, like a wetland under threat, have causes that feed each other. Solving such problems means looking at nutrient cycles, food webs, ecosystem services and human impact together, and fixing root causes rather than symptoms.

### bio-079: Ethical Frontiers: Our Responsibility to Life

- Wrong: Copy of bio-078's overview (another lesson's subject)
- Was: Explore the concepts of artificial life (alife), synthetic biology, and post-biological evolution, examining how technology could redefine and extend the boundaries of life.
- Now: Our growing power to reshape life, through de-extinction, gene editing and designer organisms, comes with real ethical responsibilities. Reshaping life responsibly means weighing the benefits against possible harms to ecosystems and people, and against what else the effort could have protected.


## Geopolitics

### geo-023: The Arctic Race: Resources, Routes, and Sovereignty

- Wrong: Described rare earth supply chains (geo-021's subject), not the Arctic
- Was: Rare earth element supply chains are geopolitically critical, with China's dominance creating strategic vulnerabilities for nations dependent on these essential materials.
- Now: Melting ice is opening the Arctic's resources and new shipping routes, and nations are racing for access and sovereign control. Managing the Arctic race means balancing economic gain, care for the environment and international cooperation.

### geo-034: Sanctions as Weapons

- Wrong: Copy of geo-033's overview (another lesson's subject)
- Was: Explore how economic tools have become primary instruments of state power in modern geopolitics, shaping global alliances and conflicts without military engagement.
- Now: Sanctions are a powerful foreign policy tool, but their results vary widely, they carry serious humanitarian risks, and they can set off unintended geopolitical consequences.

### geo-035: Trade Wars & Tariffs

- Wrong: Copy of geo-034's overview (another lesson's subject)
- Was: Examine economic sanctions as a foreign policy instrument, exploring their types, objectives, effectiveness, and significant humanitarian and geopolitical consequences.
- Now: Trade wars use tariffs and other protectionist measures to reach economic or political goals, but they usually bring higher prices for consumers, disrupted supply chains, less global trade and strained relations.

### geo-036: Currency Manipulation & Financial Warfare

- Wrong: Copy of geo-035's overview (another lesson's subject)
- Was: Explore the dynamics of trade wars, tariffs, and other protectionist measures, analyzing their causes, economic impacts, and geopolitical ramifications on global trade and relations.
- Now: Countries can manipulate their currency's value to gain a trade advantage, and they can turn global financial networks like SWIFT into weapons, cutting adversaries off from international commerce.

### geo-037: Analyzing Economic Coercion

- Wrong: Copy of geo-036's overview (another lesson's subject)
- Was: Delve into the mechanisms of currency manipulation and the weaponization of global financial systems, particularly SWIFT, as tools of economic coercion and geopolitical influence.
- Now: To analyze economic coercion, work through it step by step: each side's strengths and weak points, the tools used, the goals, and the outcomes, including the unintended ones.

### geo-038: Technology Export Controls & Supply Chain Weaponization

- Wrong: Copy of geo-037's overview (another lesson's subject)
- Was: Apply a structured framework to analyze real-world instances of economic coercion, identifying key actors, tools, objectives, and assessing their effectiveness and consequences.
- Now: Export controls on critical technology and the weaponization of supply chains let nations decide who gets key innovations and exploit others' dependence on them, for strategic advantage and national security.

### geo-039: The Ethics and Effectiveness of Economic Statecraft

- Wrong: Copy of geo-038's overview (another lesson's subject)
- Was: Explore how critical technologies and global supply chains are weaponized in geopolitical competition, focusing on export controls and strategic dependencies.
- Now: Economic statecraft raises hard ethical questions about humanitarian harm and sovereignty. Whether economic statecraft works depends on the target's resilience, how many countries join in, and the goals and tools chosen.

### geo-040: Simulating a Geopolitical Economic Crisis

- Wrong: Copy of geo-039's overview (another lesson's subject)
- Was: Reflect on the complex ethical dilemmas and practical effectiveness of using economic tools as weapons, considering humanitarian impacts, international law, and long-term geopolitical consequences.
- Now: Handling a geopolitical economic crisis means understanding how economic tools affect each other, then building a strategy that limits the immediate damage and strengthens long-term resilience.


## Cultural anthropology

### anthro-055: Reflection on Medical & Psychological Anthropology

- Wrong: Copy of anthro-053's overview (another lesson's subject)
- Was: Explore how cultural values influence bioethical decisions, challenging universal Western principles.
- Now: Health, illness and mental well-being are shaped by both biology and culture. Good care has to be culturally sensitive and look at the whole person.

### anthro-074: Decolonizing Anthropology: Reclaiming Voices and Knowledge

- Wrong: Copy of anthro-073's overview, shared word for word with anthro-075
- Was: Explore the dynamic and critical discussions shaping cultural anthropology today, moving beyond traditional frameworks.
- Now: Decolonizing anthropology means facing the discipline's colonial past, questioning the dominance of Western ways of knowing, and doing ethical, collaborative research that puts indigenous voices and knowledge at the center.

### anthro-075: Multi-species Ethnography and Posthumanism

- Wrong: Copy of anthro-073's overview, shared word for word with anthro-074
- Was: Explore the dynamic and critical discussions shaping cultural anthropology today, moving beyond traditional frameworks.
- Now: Multi-species ethnography and posthumanism move humans out of the center of the story, studying how people and other living things shape each other, for a more ecologically aware view of culture.

### anthro-076: The Ontological Turn: Making Worlds, Not Just Interpreting Them

- Wrong: Copy of anthro-074's overview (another lesson's subject)
- Was: Understand the critical movement to decolonize anthropology, challenging its colonial legacy and promoting indigenous epistemologies.
- Now: The ontological turn holds that cultures do not just interpret one shared reality differently but make distinct worlds of their own. That challenges Western universalism and asks for deeper engagement with other ways of knowing.

### anthro-077: Ethical Fieldwork and Climate Change Anthropology

- Wrong: Copy of anthro-075's overview (another lesson's subject)
- Was: Explore how multi-species ethnography and posthumanism challenge anthropocentric views by focusing on the interconnectedness of human and non-human lives.
- Now: Ethical fieldwork, especially on climate change, goes beyond basic consent. It asks for constant self-reflection, ongoing engagement with communities, and research that gives back to them and stays accountable.

### anthro-078: AI, Digital Cultures, and the Future of Anthropology

- Wrong: Cut off after two words: "Explore the "
- Was: Explore the 
- Now: AI and digital technologies are creating new forms of culture, social life and identity, and anthropology needs new ethnographic methods to study algorithmic bias, human-AI relationships and digital inequality.

### anthro-079: Reflecting on Anthropology's Evolving Role

- Wrong: Copy of anthro-078's overview, shared word for word with anthro-080
- Was: Explore how artificial intelligence and digital technologies are shaping human culture and opening new frontiers for anthropological inquiry.
- Now: Today's debates are changing the anthropologist's role from detached observer to an engaged, reflexive collaborator who can bring different worldviews and multi-species perspectives to complex global problems.

### anthro-080: Challenge: Navigating Complex Cultural Challenges

- Wrong: Copy of anthro-078's overview, shared word for word with anthro-079
- Was: Explore how artificial intelligence and digital technologies are shaping human culture and opening new frontiers for anthropological inquiry.
- Now: Complex cultural challenges call for combining the field's newer ideas, from decolonization and multi-species ethnography to the ontological turn and the study of AI and climate change, into ethical, fair and culturally informed solutions.


## Options trading

### opt-047: Reflection: Balancing Complexity and Opportunity

- Wrong: Copy of opt-046's overview (another lesson's subject)
- Was: Delve into Broken Wing Butterflies and the principles of constructing custom options spreads to match precise market views and risk tolerances.
- Now: Advanced multi-leg strategies let you express precise market views and shape your risk and reward, but they bring combined Greeks to track, more active management, liquidity costs and more room for miscalculation.


## Crypto trading

### crypto-013: Exercise: Comparing Layer 1 and Layer 2 Solutions

- Wrong: Copy of crypto-012's overview (smart contract platforms); the lesson compares Layer 1 and Layer 2
- Was: This lesson introduces smart contracts, their execution, and explores prominent platforms like Ethereum, Solana, and Avalanche, highlighting their unique features and the concept of EVM compatibility.
- Now: Layer 1 blockchains are built for security and decentralization, but their limited throughput can mean congestion, slow transactions and high fees. Layer 2 solutions such as rollups process transactions off the main chain and report the results back, raising throughput while keeping the Layer 1's security.


## Finance and investing

### fi-023: The Ultimate Goal: Estimating Intrinsic Value

- Wrong: Copy of fi-022's overview: described earnings quality and moats; the lesson covers intrinsic value
- Was: Assessing earnings quality and identifying competitive moats are essential qualitative aspects of fundamental analysis that protect a company's long-term profitability.
- Now: Intrinsic value is what a company is truly worth, independent of its market price. You estimate intrinsic value with methods like discounted cash flow, dividend discount and multiples, and buying below it gives you a margin of safety.


## World building

### world-014: Map Making -- From Sketch to World Atlas

- Wrong: Same text as the first sentence of its own overview (newly found)
- Was: Maps are more than just geographical diagrams; they are powerful storytelling tools that can ground your world in reality and immerse your readers.
- Now: A map keeps your world consistent, with travel times that add up and rivers that run downhill, and it draws readers in. Build it in stages: a rough sketch, then geology, then settlements, then names and notes, then style.
