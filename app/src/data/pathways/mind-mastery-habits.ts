import type { PathwayLesson } from '@/types';

export const atomicHabitsLessons: PathwayLesson[] = [
  {
    id: 'mm-habits-001',
    title: 'The 1% Rule - The Power of Compound Growth',
    type: 'intro',
    duration: 12,
    xpReward: 100,
    content: {
      overview: 'Discover how tiny 1% improvements compound into remarkable results over time, fundamentally changing how you approach personal growth.',
      mainContent: `**The Mathematics of Marginal Gains**

Small habits behave a lot like compound interest. The writer James Clear is one of many who have made this comparison, and it is more than a metaphor. The arithmetic works the same way.

**The 1% Better Formula**

If you improve by just 1% each day for one year, you'll end up 37 times better by the end. Conversely, if you decline by 1% daily, you'll decline to nearly zero. Here's the math:

- 1.01^365 = 37.78 (1% better every day)
- 0.99^365 = 0.03 (1% worse every day)

This reveals why small habits matter more than big transformations. The difference between who you are and who you could be lies in the accumulation of thousands of tiny decisions.

**Why We Underestimate Small Changes**

Our brains are wired to value immediate rewards over delayed gratification. When you skip one workout, eat one unhealthy meal, or procrastinate for one hour, the immediate consequence is minimal. This creates a dangerous illusion that small choices don't matter.

> "The slow pace of transformation makes it easy to let a bad habit slide. If you eat an unhealthy meal today, the scale doesn't move much. But compound the effect over two, ten, or twenty years and it becomes a problem."

**The Valley of Disappointment**

Most people quit habits because they expect linear progress but experience something different. In the early stages, your efforts seem to produce no results. That gap between what you expect and what you see is where most people give up.

**Real-World Example: British Cycling**

When Dave Brailsford took over British Cycling in 2003, he implemented a strategy of "aggregation of marginal gains"—finding 1% improvements in everything: aerodynamics, tire weight, seat comfort, even teaching riders proper hand-washing to avoid illness. Within five years, British cyclists dominated the Tour de France and Olympics.

**The Ice Cube Analogy**

Imagine an ice cube sitting in a cold room at 25°F. You raise the temperature one degree at a time: 26°F, 27°F, 28°F... nothing happens. Then at 32°F, the ice begins to melt. The previous degrees weren't wasted—they were building potential energy. Your habits work the same way.

**Applying This to Your Life**

Stop asking "How can I achieve my goal?" and start asking "What small improvement can I make today?" The question isn't whether 1% matters—it's whether you have the patience to let it compound.`,
      keyTakeaway: 'Success is the product of daily habits, not once-in-a-lifetime transformations—getting 1% better every day counts for a lot in the long run.',
      actionItem: 'Identify one area of your life and commit to a 1% improvement today. Write it down: "Today I will improve my [area] by [specific tiny action]."',
    }
  },
  {
    id: 'mm-habits-002',
    title: 'Habits and Identity - Acting Like the Person You Want to Be',
    type: 'concept',
    duration: 14,
    xpReward: 120,
    content: {
      overview: 'Why a habit lasts longer once it becomes part of how you see yourself, and how small actions slowly change that picture.',
      mainContent: `**Three Places Change Can Start**

When people try to change, they usually start with what they want to get: lose 8 kilos, score 90 per cent, save for a flat. A second place to start is what you do each day, your routines. A third is how you see yourself, the kind of person you think you are.

All three matter, and they feed each other. This lesson is about the third, because it is the one people most often skip, and it is what keeps the other two going once the first burst of motivation fades.

**Why Self-Image Matters**

Motivation is good at starting things and bad at keeping them going. A habit lasts longer when it stops being something you are trying to do and becomes part of how you see yourself.

Picture two cousins at a family wedding, both offered a plate of sweets after dinner:
- Ravi: "I shouldn't, I'm on a diet."
- Anil: "No thanks, I don't really eat sweets at night."

Ravi is holding out against what he wants. Anil is describing who he is. Ravi's diet has an end date. Anil's habit does not.

**What Psychologists Have Found**

In the 1970s the psychologist Daryl Bem argued that we often work out what we believe about ourselves by watching what we do, much as we judge other people. Later researchers looked at the words we use. In one set of studies, asking people about "being a voter" rather than "voting" made them somewhat more likely to vote, though later attempts to repeat this have had mixed results. The broad point holds: identity is not fixed. It is built partly from our own actions and the labels we accept.

**Actions Build the Picture**

So the loop runs both ways. Who you think you are shapes what you do, and what you do slowly changes who you think you are. No single morning of study makes you "someone who studies". But each one adds to the evidence, and after enough mornings, skipping starts to feel out of character.

- Each page you write makes "writer" a little more believable
- Each evening walk makes "someone who looks after their health" a little more true
- Each time you speak up in a meeting, "someone who shares ideas" fits a little better

**Two Steps**

1. **Decide who you want to be.** Not the result, but the kind of person who would get it: "someone who keeps their body strong", "someone who is careful with money".
2. **Collect small proof.** Choose actions small enough to do even on a bad day: ten push-ups, ₹100 into savings, one page of reading. Each one is proof, not a performance.

**Watch the Labels You Already Use**

The same process can work against you. "I'm not a morning person." "I'm hopeless with numbers." "I'm just lazy." Said often enough, these become reasons not to try, and each skipped try seems to confirm the label. Notice what you say about yourself, and ask whether it is a fact or a habit of speech.

**Limits**

Identity is not magic. Saying "I am a runner" while never running will not make you one. An identity held too tightly can also make a slip feel like a crisis: "I missed a week, so I'm not really a runner." Keep the label loose and the actions small. And some things, like illness or caring for a parent, change what is possible. Adjusting a habit then is not a betrayal of who you are.

**A Useful Question**

When you are unsure what to do, ask: "What would someone who [your chosen identity] do right now?" Then do the smallest version of that.`,
      keyTakeaway: 'Motivation can start a habit, but seeing yourself as the kind of person who does it keeps it going. Small actions slowly build that picture, so choose who you want to be and collect proof one small action at a time.',
      actionItem: 'Write down the identity you want to build: "I am the type of person who ___." Then identify one small action you can take today that proves it a little.',
    }
  },
  {
    id: 'mm-habits-003',
    title: 'The Habit Loop Deep Dive',
    type: 'concept',
    duration: 15,
    xpReward: 130,
    content: {
      overview: 'Every habit runs on the same small loop: a cue, a pull of anticipation, an action, and a reward. Learn to see the four parts, so you know where to step in.',
      mainContent: `**A Habit Is a Loop**

Think of the last time you reached for your phone without deciding to. Something set it off, you wanted something, you acted, and you got a small pay-off. Run that sequence enough times in the same setting and it stops needing a decision. That is a habit.

People who study habits describe this loop in slightly different ways. The journalist Charles Duhigg made a three-part version popular: cue, routine, reward. The psychologist Wendy Wood stresses how much of it is set off by the setting we are in. Others split out the wanting in the middle. This course uses four parts, because each one gives you a different place to act.

**1. The Cue**

A cue is whatever starts the habit. It is often so ordinary you never notice it:

- **A time**: 4 pm, when the office chai arrives
- **A place**: the sofa, where the TV remote lives
- **A feeling**: boredom in a queue, worry before a meeting
- **A person**: the friend you always order food with
- **Something you just did**: you finish dinner, so you light up or pick up the phone

The next lesson is about changing cues by changing what is around you.

**2. Anticipation**

A cue matters only because it promises something. When you hear the notification tone, you are not drawn to the phone. You are drawn to the small hope of news, a reply or a laugh. What we want is usually a change in how we feel: less bored, less tired, less alone.

That is why the pull is strongest before the reward, not during it. A later lesson shows how to give a dull habit something to look forward to.

**3. The Action and Its Friction**

The action is the habit itself: picking up the phone, lacing your shoes, opening the namkeen. Whether it happens depends on two things, how strong the pull is and how much effort stands in the way. A habit with a small pull can still happen often if it takes no effort at all. A habit you want badly can still fail if it needs ten steps to begin.

Friction is often the easiest part to change, and a later lesson is about lowering it for the habits you want.

**4. The Reward**

The reward is what you get at the end: the taste of the chai, the laugh from the video, the relief of a cleared inbox. It does two jobs. It meets the want for now, and it teaches your brain that this sequence is worth repeating next time the cue appears. Rewards that come quickly teach fastest, which is why good habits with slow pay-offs need help.

**Reading a Habit**

Take an evening habit many of us know:

- **Cue**: you sit on the bed after dinner
- **Anticipation**: you want to switch off after a long day
- **Action**: open the reels app, with no effort, since it is on the home screen
- **Reward**: a few laughs, and the day feels further away

Written out, the habit stops being "no willpower". It becomes four parts you can work on. Move the phone (cue). Find another way to switch off, such as a short walk or a novel (anticipation). Log out of the app (friction). Notice how you actually feel after forty minutes of reels (reward).

**A Useful Map, Not a Law**

Real habits are messier than four boxes. Parts overlap, and one cue can set off several habits. Treat the loop as a way to look at a habit, not as a rule your brain must follow.`,
      keyTakeaway: 'A habit is a loop: a cue sets it off, anticipation pulls you in, the action happens if the effort is low enough, and the reward teaches you to repeat it. Each part is a place to step in.',
      actionItem: 'Pick one habit, good or bad, and write down its cue, what you are hoping for, how much effort it takes, and what you get at the end. Circle the part that would be easiest to change.',
    }
  },
  {
    id: 'mm-habits-004',
    title: 'Environment Design - Putting Good Habits in Plain Sight',
    type: 'concept',
    duration: 13,
    xpReward: 120,
    content: {
      overview: 'Most habits are set off by what you see around you. Learn to arrange your rooms, desk and phone so the good choice is in front of you and the bad one is out of reach.',
      mainContent: `**Habits Start With What You See**

Most of what you do in a day is not decided. It is triggered. You see the phone on the bed and pick it up. You see the biscuit tin on the counter and open it. The thing in front of you starts the habit before you have had a thought about it.

That is good news. If surroundings start habits, you can change habits by changing your surroundings.

**Notice Before You Change**

Take one ordinary weekday and write down everything you do from waking up to leaving home. Next to each item, put a plus if it helps the person you want to be, a minus if it works against that, and nothing if it is neutral.

Most people find a few surprises. "Check phone in bed" often shows up before "brush teeth". You cannot fix what you have never looked at.

**Put the Good Cue in Plain Sight**

Make the start of a good habit hard to miss:

- Want to drink more water? Keep a filled steel bottle on your desk, not in the kitchen
- Want to walk in the evening? Leave your walking shoes by the door, not in the cupboard
- Want to practise the harmonium? Keep it open on a stool, not packed in its cover
- Want to take your tablets? Put the pill box next to your toothbrush

The more often your eyes land on the cue, the more often the habit gets a chance to start.

**Places Carry Habits**

Places pick up habits too. If you work, eat, scroll and sleep on the same bed, the bed has no single meaning, and your mind does not know which mode to be in.

Try giving each spot one main job. The desk is for work. The bed is for sleep. In a small flat, give the job to an object instead: one cushion you only read on, one corner of the balcony for your morning prayer or stretches.

**Hide the Bad Cue**

Breaking a habit works the other way round. Make its cue hard to see and hard to reach:

- Move social apps off the home screen, or log out after each use
- Keep the namkeen packets on the top shelf, or do not buy them
- Remove your saved card from shopping apps so every order needs a few extra steps
- Charge your phone in the kitchen, not beside your pillow

**Why This Beats Willpower**

Resisting a temptation that sits in front of you all evening is tiring, and willpower runs out. Not seeing the temptation at all costs nothing. People who seem very disciplined often just live in spaces where the tempting thing is rarely in view.

**Where It Stops Working**

Changing your surroundings is strong, but it has limits:

- Cues creep back. The phone drifts back to the bed within a week, so check your setup now and then
- In a shared home you do not control every shelf. Talk to your family before hiding the sweets they bought
- A deep craving, such as smoking or gambling, will look for cues on its own. Surroundings help, but you may also need support from a doctor or a group

**One Small Example**

Meera in Pune kept losing her nights to reels. She moved her charger to the kitchen, bought a cheap alarm clock and put a novel on her pillow each morning. She did not try harder. She just made the reel harder to reach than the book.`,
      keyTakeaway: 'Your surroundings start most of your habits. Put good cues where you will see them, hide bad ones, and you will rely far less on willpower.',
      actionItem: 'Pick one good habit and put its cue where you cannot miss it today. Then pick one bad habit and move its cue out of sight or out of reach.',
    }
  },
  {
    id: 'mm-habits-005',
    title: 'Temptation Bundling - Pairing Needs with Wants',
    type: 'concept',
    duration: 12,
    xpReward: 110,
    content: {
      overview: 'We act on what we look forward to. Learn to tie a habit you need to do to something you enjoy, so the habit borrows some of that pull.',
      mainContent: `**Why Looking Forward Matters**

We do not only act for rewards. We act because we expect them. Brain researchers have found that the chemical messenger dopamine responds to signals that a reward is coming, not only to the reward itself. The wanting pulls us into action, often more than the having.

So a habit is easier to keep when there is something in it to look forward to. Many good habits have nothing like that. Filing receipts, folding clothes and the treadmill rarely make anyone excited.

**Pairing a Need With a Want**

One fix is to link the two. Allow yourself something you enjoy only while doing something you put off. The behavioural scientist Katy Milkman calls this temptation bundling. In one of her studies, people who could listen to gripping audiobooks only at the gym went to the gym more often, at least for a while.

Some pairings to try:

- Watch the cricket highlights only on the exercise cycle
- Order from your favourite café only on the evening you sit down to do your accounts
- Listen to your favourite podcast only while ironing
- Call your old college friend only during your evening walk

The rule only works if the treat stays locked to the task. If you also watch the highlights on the sofa, the pull is gone.

**Use What You Already Do Often**

The psychologist David Premack noticed long ago that something a person does often and freely can reward something they do rarely. You already check messages ten times an hour. Make it the reward: finish the first page of the report, then check.

**People Make Habits Attractive**

We copy the people around us, especially family, friends and anyone we admire. A habit feels natural when it is normal in your group. If you want to run, a Sunday running group in your local park does more than an app. If you want to read, a reading circle makes the next book feel like a plan, not a chore.

**Change the Words You Use**

How you describe a habit changes how it feels. "I have to cook" sounds like a burden. "I get to eat food I trust" sounds like a choice. This is not magic. It just points your mind at the part of the habit that is worth having.

**Where Bundling Fails**

- The treat can swallow the task. If the show is more absorbing than the treadmill is hard, you slow to a walk
- Some tasks need full attention. Studying with a song you love may feel nice but teach you less
- The effect can fade once the novelty wears off, so swap the treat now and then

**Watch for Bundles Made for You**

Companies use the same idea on you. Reward points, cashback and a little animation after each purchase are all there to make spending feel attractive. Ask whether a bundle is helping your goal or the seller's.`,
      keyTakeaway: 'A habit sticks more easily when there is something in it to look forward to. Tie a task you put off to a treat you enjoy, and keep the treat for that task only.',
      actionItem: 'Write one pairing in this form: "I only get [treat] while or after [task]." Keep it for one week and notice whether the task gets easier to start.',
    }
  },
  {
    id: 'mm-habits-006',
    title: 'The Two-Minute Rule - Lowering the Friction to Start',
    type: 'concept',
    duration: 11,
    xpReward: 110,
    content: {
      overview: 'Starting is the hardest part of most habits. Learn to shrink a habit until starting it takes under two minutes, then let it grow from there.',
      mainContent: `**Starting Is the Hard Part**

Most habits do not fail in the middle. They fail at the start. The run is fine once you are outside. The hard part is getting off the sofa and finding your shoes. So the best place to work on a habit is the first few minutes.

**Planning Can Feel Like Doing**

It is easy to prepare instead of act:

- Comparing running shoes online is not running
- Reading ten articles about mutual funds is not starting a SIP
- Writing a perfect study timetable is not studying

Preparing feels useful, and some of it is. But only the doing changes anything. If you notice you have planned the same habit three times, it is time to do a small version of it.

**Friction Decides More Than We Admit**

People tend to take the easiest path open to them. It is not laziness. The brain saves effort wherever it can. So make the good habit the easy path:

- Leave the yoga mat rolled out in the corner
- Keep the guitar on a stand, not zipped in its bag
- Chop vegetables for the week on Sunday
- Keep your gym bag packed in the car

Every step you remove between you and the habit makes it more likely to happen.

**Shrink the Habit**

When you start a new habit, make the first version take less than two minutes:

- "Read every night" becomes "read one page"
- "Do yoga daily" becomes "roll out the mat"
- "Learn Tamil script" becomes "write one letter"
- "Go for a run" becomes "put on my running shoes"

It sounds too small to matter. That is the point. A tiny step is hard to argue with, even on a bad day.

**The Point Is Showing Up**

In the first weeks, you are not training your body or your skill. You are training the act of starting. You are becoming someone who opens the book every night. A habit has to exist before it can be improved.

Once you have started, carrying on is often easy. Shoes on, you might as well step out. Outside, you might as well walk to the corner.

**Grow It Slowly**

After a week or two of the tiny version, add a little. One page becomes five. Five minutes becomes ten. Grow only as fast as you can keep it up. A jump from one page to one hour usually ends the habit.

**Give It a Start Signal**

A short, fixed routine just before the habit tells your mind what comes next. Fill your water bottle, sit at the same desk, set a timer. Or light a diya, sit on the mat, close your eyes. Over time the routine starts the habit for you.

**When the Rule Misleads**

- It can become a hiding place. Putting on shoes for a month and never leaving the house is not a running habit
- Some goals need volume. A musician has to practise for longer than two minutes sooner or later
- Tiny steps make starting easy, but they do not make hard work easy. Expect effort once you grow the habit

Use the two-minute version to begin, then let the habit grow.`,
      keyTakeaway: 'Make the first version of a habit so small it takes under two minutes, so you can start even on a bad day. Grow it slowly once showing up is automatic.',
      actionItem: 'Choose one habit you keep putting off and write its two-minute version: "My first step is ___." Do only that every day this week.',
    }
  },
  {
    id: 'mm-habits-007',
    title: 'Immediate Rewards - Why Habits Need Instant Satisfaction',
    type: 'concept',
    duration: 12,
    xpReward: 115,
    content: {
      overview: 'Habits stick when they feel good soon after you do them. Learn to add small, fitting rewards so good habits pay off today, not only years from now.',
      mainContent: `**Now Beats Later**

Our minds weigh what happens now far more heavily than what happens later. That is a problem for good habits, because their costs come first and their rewards come late:

- A ₹2,000 SIP feels like money gone today. The benefit shows up years later
- A morning walk is tiring now. The better health comes over months
- Studying is dull tonight. The exam result is weeks away

Bad habits work the other way. The samosa tastes good right now. The cost arrives slowly, out of sight. No wonder the bad habit often wins.

**What Feels Good Gets Repeated**

A simple rule of behaviour: what is rewarded right away tends to be repeated, and what feels bad right away tends to be avoided. So if a good habit gives no reward today, give it one.

**Add a Small Reward Right Away**

Choose a reward you can have just after the habit:

- After your walk, the good masala chai you save for that moment
- After logging the day's expenses, ten minutes of your favourite show
- After an hour of study, a short call with a friend

Pick a reward that fits the goal. Rewarding a workout with a plate of jalebis pulls in two directions. A good reward feels like a small celebration of the habit, not a step back from it.

**Seeing Progress Feels Good**

Watching progress pile up is a reward in itself. A wall calendar where you tick each day you practised works well. After a few ticks in a row, you start to protect the line of ticks. Many apps use a streak number for the same reason.

**Make the Invisible Win Visible**

Some habits are about not doing something: not ordering in, not smoking, not buying on impulse. Their reward is invisible, because you cannot see money you did not spend.

So make it visible. Each time you skip a ₹300 food order, move ₹300 to a separate savings account on UPI. Write down the number of days since your last cigarette. Watching that number grow gives you something to feel today.

**Plan for the Bad Day**

You will miss a day. Decide now what you will do when that happens: the smallest possible version the next day, and no guilt spiral. One missed day does little harm. Letting it turn into a missed month does.

**When Rewards Backfire**

- Rewards can crowd out enjoyment. If you already love painting, paying yourself to paint can make it feel like a job
- A reward that is too big becomes the goal, and the habit stops when the reward does
- Streaks can turn into stress. If a broken streak makes you want to quit, stop counting for a while

The aim is to use small rewards to get a habit going, until the habit's own payoff, such as better sleep, a calmer mind or a growing account, is enough.

**Who You Become**

The deepest reward is quieter. Each time you do the habit, you collect a little more proof that you are the kind of person who does it. That proof is satisfying, and it keeps you going long after the chai and the ticks stop mattering.`,
      keyTakeaway: 'We favour rewards we can feel now, so a good habit needs a small, fitting pay-off today. Use rewards and visible progress to start a habit, then let its real benefits take over.',
      actionItem: 'Add one small reward to a habit you are building, and make sure it fits the goal. Write: "Right after [habit], I will [reward]." Try it for a week.',
    }
  },
  {
    id: 'mm-habits-008',
    title: 'Anchoring New Habits to Old Ones',
    type: 'concept',
    duration: 11,
    xpReward: 115,
    content: {
      overview: 'Learn to tie a new habit to something you already do every day, so the old routine becomes its reminder.',
      mainContent: `**Borrowing a Cue You Already Have**

Every new habit needs a cue, something that reminds you to do it. Alarms and sticky notes work for a while, then you stop noticing them. There is a kind of cue that does not wear out: something you already do every day without thinking.

You brush your teeth, make tea, lock the front door and sit down at your desk. Each of these happens reliably. Tie a new habit to one of them and it gets a ready-made reminder.

The Stanford behaviour researcher BJ Fogg calls the existing routine an anchor. Others call the method habit stacking. The recipe is the same:

**"After I [existing routine], I will [new small habit]."**

- After I put the pressure cooker on, I will do ten squats while it whistles
- After I sit down at my desk, I will write the one task that matters most today
- After I switch off the TV at night, I will lay out tomorrow's clothes
- After I park the scooter at the office, I will take three slow breaths before going in

**Why It Works**

It builds on the work of the psychologist Peter Gollwitzer, who found that deciding exactly when and where you will act makes you more likely to follow through than a general intention does. A later lesson in this level covers those plans in detail. An anchor is a "when" you do not have to remember: the old routine is itself the reminder.

**Choosing a Good Anchor**

The anchor matters more than the new habit. A good one is:

1. **Daily**: it happens every day, including weekends if the new habit should
2. **Precise**: it has a clear moment. "After I pour my tea" works. "In the morning" does not
3. **A good fit**: the new habit makes sense right after it, in the same place and mood

Good anchors: brushing your teeth, the first cup of tea, getting into bed, unlocking your phone in the morning, arriving at work.

Weak anchors: "after lunch" (when exactly?), "when I feel stressed" (a feeling, not a moment), "when I get time" (never).

**Keep the New Habit Tiny**

Fogg's advice is to make the new habit almost too small to skip: one push-up, one line in a journal, one glass of water. At first the aim is to make the link automatic, not to get results. Once the link holds, the habit can grow. This fits the two-minute idea from earlier in this level.

**Building a Chain**

Once one link holds, the new habit can become the anchor for the next:

1. After I pour my morning tea, I will open my notebook
2. After I open my notebook, I will write three lines about yesterday
3. After I write those lines, I will choose today's most important task
4. After I choose it, I will start on it before checking my phone

Each step cues the next, and the morning starts to run on its own.

**Adding Something to Look Forward To**

You can combine an anchor with the pairing idea from the temptation-bundling lesson:

1. After I get to my desk, I will make the one call I have been putting off (need)
2. After that call, I will check the cricket score (want)

**Common Mistakes**

1. **Too much at once**: adding five new habits to one morning
2. **A shaky anchor**: a routine that does not happen every day
3. **A poor fit**: tying exercise to getting into bed, or reading to a time when you are always rushed
4. **Vague wording**: "after lunch" instead of "after I wash my lunch box"

**Start With One**

Write your first anchor sentence and stick it where the anchor happens: on the bathroom mirror, on the tea tin, beside the desk. Keep it going for a couple of weeks before adding another link.`,
      keyTakeaway: 'A routine you already do every day can be the cue for a new habit. Pick a precise, daily anchor, keep the new habit tiny, and add one link at a time.',
      actionItem: 'Write your first anchor sentence: "After I [something you already do daily], I will [new tiny habit]." Stick it where the anchor happens and keep it going for two weeks.',
    }
  },
  {
    id: 'mm-habits-009',
    title: 'Breaking Bad Habits - Working the Loop in Reverse',
    type: 'concept',
    duration: 14,
    xpReward: 125,
    content: {
      overview: 'The loop that builds a habit can be worked backwards to weaken one. Learn to hide the cue, take the shine off the pull, add friction and make the habit cost you something today.',
      mainContent: `**The Same Loop, Worked Backwards**

Earlier lessons used the habit loop to build good habits: put the cue in sight, give the habit something to look forward to, lower the friction, and add a quick reward. A bad habit runs on the same loop. So you can weaken it at the same four points, by turning each move around.

| To build a habit | To weaken one |
|------------------|---------------|
| Put the cue in sight | Hide the cue |
| Give it something to look forward to | Take the shine off the pull |
| Lower the friction | Raise the friction |
| Reward it right away | Make it cost you right away |

You do not need all four for every habit. One or two well-chosen changes often do most of the work.

**1. Hide the Cue**

Most bad habits start with something you see or a situation you walk into. Cut down how often you meet it:

- Turn off notifications for the apps that pull you in, or move them into a folder off the home screen
- Stop buying the biscuits instead of trying to leave them in the tin
- Take a different route home if it passes the shop where you always buy cigarettes
- Unfollow the sale pages and leave the shopping groups that end in an order

This beats willpower because a cue you never meet asks nothing of you.

**2. Take the Shine Off the Pull**

A bad habit feels attractive because of what you expect from it. Look at it plainly. Write down what the habit actually gives you, and what it costs: the ₹400 late-night food order, the headache after a third coffee, the hour lost to a game you did not enjoy.

Then look at the want underneath. If the late-night order is really about winding down, find another way to wind down: a bath, a phone call, a cup of haldi milk. A want that is met another way pulls less.

How you talk about the habit matters too. "I can't have sweets" sounds like a rule someone gave you. "I don't eat sweets after dinner" sounds like a choice about who you are, and choices are easier to keep than rules.

**3. Raise the Friction**

Make the habit take more steps:

- Log out of social apps after each use, so every visit needs a password
- Delete saved cards from shopping apps
- Keep the TV remote in a drawer in another room
- Leave your wallet at home when you go for a walk past the sweet shop

You are not making the habit impossible, just slow enough that the pull fades before you finish the steps.

**4. Make It Cost You Right Away**

Bad habits feel good now and hurt later. Bring some of the cost forward:

- Tell a friend your plan and agree to message them each evening
- Promise that every slip means ₹200 into a jar for a cause or a person you would rather not fund
- Say your commitment out loud to your family, so a slip is seen

**Expect Slips**

An old habit leaves a trace. Months later, a stressful week can bring it back. That is normal, not failure. Notice the cue that set it off, repair that part of your setup, and carry on. For strong cravings such as smoking, gambling or alcohol, these tools help, but support from a doctor or a group often matters more.`,
      keyTakeaway: 'A bad habit runs on the same loop as a good one, so weaken it at the same points: hide the cue, look plainly at what it gives you, add steps, and make each slip cost something now.',
      actionItem: 'Choose one habit you want to weaken. Write one change for each part of the loop: the cue you will hide, the want you will meet another way, the friction you will add, and the cost you will bring forward.',
    }
  },
  {
    id: 'mm-habits-010',
    title: 'Why Progress Stays Hidden at First',
    type: 'concept',
    duration: 10,
    xpReward: 100,
    content: {
      overview: 'Why new habits often seem to do nothing for weeks or months, how to tell hidden progress from a broken method, and how to keep going through the flat stretch.',
      mainContent: `**Effort Now, Results Later**

When you start a habit, you expect steady effort to give steady results: study an hour a day and feel a little sharper each week. Often it does not work like that. For weeks, sometimes months, nothing seems to change. Then, fairly suddenly, it does.

That early stretch is a plateau of hidden progress. The work is being stored up, but the results have not shown yet. It is the point where most people quit.

**Why Results Lag**

Many results only show once enough has built up underneath:

- **Skills** improve in steps too small to notice day to day. A tabla student practises the same bols for weeks and hears no difference, until one day a fast passage simply comes out clean
- **Bodies** change slowly. Fitness and weight respond to weeks of effort, not days, and daily ups and downs hide the trend
- **Savings** look tiny at first. ₹2,000 a month into a recurring deposit feels like nothing in the first year. The total only starts to look real later, as deposits and interest pile up
- **Reputations** build quietly. A freelancer's careful work for small clients goes unnoticed, until one referral leads to three more

Some changes also have thresholds. Water heated slowly shows little, then starts to boil. A language learner follows almost nothing of a film, then one day follows most of it.

**Why People Quit Here**

People expect progress to track effort in a straight line. When the line stays flat, they decide the habit "isn't working" and stop, often just before it would have paid off.

The mistake is usually not the habit. It is the timeline in their head.

**What Is Happening Underneath**

During the flat stretch you are:
- Practising until the skill gets easier
- Learning what works and what does not
- Making the habit itself more automatic
- Becoming, a little more each day, someone who does this

None of this shows on the scale or the marksheet. It is still real.

**A Caution**

Not every flat line is hidden progress. Sometimes the method is wrong: you are practising the wrong thing, eating more than you think, or studying in a way that does not stick. If months pass with no change at all, check the method. Ask a teacher, coach or doctor, or look at what people who succeed actually do. Patience helps a sound plan. It does not fix a broken one.

**Getting Through the Plateau**

1. **Judge the day by whether you did it.** "Did I practise today?" is in your control. "Am I good yet?" is not, yet
2. **Track the action.** A tick on a calendar, as in the habit-tracking lesson, shows progress when results do not
3. **Look further back.** Compare yourself with three months ago, not last week. Record yourself, photograph your work, keep old notebooks
4. **Set a review date.** Decide in advance when you will judge results, say after three months, and do not judge before then
5. **Count small signs.** Easier starts, fewer skipped days and less effort are all signs the habit is taking hold

**Patience on Purpose**

Patience here is not just waiting. It is choosing to keep showing up while nothing seems to change, because you know this is how this kind of progress usually arrives. Anyone can keep a habit when results are visible. The people who get far are often the ones who kept going when they were not.`,
      keyTakeaway: 'Habits often show nothing for weeks before results appear, because progress builds up out of sight. Judge each day by whether you did the habit, check that the method is sound, and give it time before deciding it failed.',
      actionItem: 'Pick one habit that seems to be going nowhere. Write down the date you will judge it, at least three months after you started, and one small sign of progress you can check before then, such as fewer skipped days.',
    }
  },
  {
    id: 'mm-habits-011',
    title: 'Implementation Intentions',
    type: 'concept',
    duration: 10,
    xpReward: 105,
    content: {
      overview: 'Transform vague aspirations into concrete action plans by specifying exactly when, where, and how you will execute your habits.',
      mainContent: `**The Specificity Advantage**

Many people have goals like "I want to exercise more" or "I should read more." These are not plans—they're wishes. Research consistently shows that people who specify when, where, and how they will act are dramatically more likely to follow through.

> "People who make a specific plan for when and where they will perform a new habit are more likely to follow through."

**The Implementation Intention Formula**

**"I will [BEHAVIOR] at [TIME] in [LOCATION]."**

Not: "I will exercise more"
But: "I will do 20 push-ups at 7am in my bedroom"

Not: "I should read more"
But: "I will read for 15 minutes at 9pm in my living room chair"

Not: "I need to meditate"
But: "I will meditate for 5 minutes at 6:30am in my kitchen"

**Why Specificity Works**

1. **Removes decision-making**: You don't have to decide when or where to act—it's predetermined
2. **Creates clear cues**: Time and location become automatic triggers
3. **Reduces ambiguity**: There's no room for rationalization ("I'll do it later")
4. **Enables planning**: You can prepare your environment in advance

**The Research**

In a study of voters, one group was asked if they planned to vote. Another group was asked to specify when they would vote, where they would vote from, and how they would get there. The second group voted at significantly higher rates.

Similar studies show implementation intentions increase:
- Exercise adherence
- Healthy eating
- Study completion
- Medication compliance
- Environmental behaviors

**Coping Plans: The "If-Then" Extension**

Implementation intentions become even more powerful when combined with coping plans—predetermined responses to obstacles.

**"If [OBSTACLE], then I will [RESPONSE]."**

Examples:
- If I'm too tired for a full workout, then I will do a 5-minute walk
- If I'm tempted to check social media, then I will take three deep breaths first
- If I miss my morning meditation, then I will do it during my lunch break
- If someone offers me unhealthy food, then I will say "No thanks, I just ate"

**Creating Your Implementation Stack**

Combine multiple techniques:

1. **Implementation Intention**: "I will [HABIT] at [TIME] in [LOCATION]"
2. **Anchor**: "After [CURRENT HABIT], I will [NEW HABIT]"
3. **Coping Plan**: "If [OBSTACLE], then [RESPONSE]"

Example stack:
- I will write at 6am at my desk (implementation intention)
- After I pour my coffee, I will open my writing document (anchor)
- If I feel blocked, then I will write "I don't know what to write" until ideas come (coping plan)

**The Failure Point Analysis**

Think through your typical failure modes for each habit and create specific coping plans:

- When do you usually fail? → Create an if-then plan
- What excuses do you make? → Pre-commit responses
- What obstacles arise? → Plan around them

**Making It Visual**

Write your implementation intentions somewhere visible. The written commitment serves as both a reminder and a contract with yourself.

Keep it simple: One small card with:
- I will [habit] at [time] in [location]
- If [obstacle], then [response]

**The Power of Pre-Commitment**

By deciding in advance, you're making the choice during a moment of clarity—not during a moment of temptation or fatigue. This is when your prefrontal cortex is in charge, not your impulses.`,
      keyTakeaway: 'Vague intentions rarely become actions—specifying exactly when, where, and how you will perform a habit eliminates decision fatigue and dramatically increases follow-through.',
      actionItem: 'Write one implementation intention right now: "I will [BEHAVIOR] at [TIME] in [LOCATION]." Then add a coping plan: "If [likely obstacle], then I will [specific response]."',
    }
  },
  {
    id: 'mm-habits-012',
    title: 'Habit Tracking Systems',
    type: 'concept',
    duration: 12,
    xpReward: 115,
    content: {
      overview: 'A simple record of the days you kept a habit turns slow, hidden progress into something you can see. Learn what to track, how to keep it light, and when tracking starts to work against you.',
      mainContent: `**Why Write It Down**

Good habits pay off slowly. A month of evening walks does not show up in the mirror, and a month of ₹100-a-day savings does not feel like much. With nothing to see, it is easy to decide the habit is not working and drop it.

A tracker fixes that. It is just a record of the days you did the habit. That small record does several jobs at once:

- **It is proof.** Each mark says you are someone who does this, and that proof builds on itself
- **It shows progress.** Twenty marks on a page are hard to argue with, even when the results have not arrived yet
- **It gives a reward right away.** Marking the day feels good, which is the quick pay-off a slow habit lacks
- **It keeps you honest.** "I have been walking most days" often turns out to be three days out of ten

**Ways to Track**

Pick the one you will actually keep up:

1. **A wall calendar.** Tick each day you did the habit. Low effort and always in view
2. **A notebook.** One line per day, with a word or two about how it went
3. **An app.** Handy if your phone is always with you, but easy to ignore among other notifications
4. **Jars and coins.** Move one coin or bead from one jar to another each time you do the habit. Watching one jar fill is surprisingly satisfying

Keep the tracker where the habit happens. A calendar beside the yoga mat works better than an app you have to open.

**Track What You Control**

Track the action, not the result:

- "Minutes walked", not "kilos lost"
- "Pages written", not "chapter finished"
- "Calls made to customers", not "orders won"

You decide whether you walk today. You do not fully decide what the scale says. Tracking the action keeps your attention on the part that is yours.

**Keep It Light**

Tracking takes effort too. If it becomes a chore, it will stop, and the habit may stop with it.

- Start by tracking one habit, not ten
- Add another only when the first feels easy to record
- Stop tracking a habit once it runs on its own. You do not need to tick off brushing your teeth

**When Tracking Turns Against You**

- **The number becomes the goal.** A warning known as Goodhart's law, after the economist Charles Goodhart, is often put like this: once a measure becomes a target, it stops being a good measure. If you start rushing through ten pages to get the tick, the tick has stopped meaning reading
- **A broken row feels like failure.** A long row of ticks can make one missed day feel like the end. It is not. Skip, then tick the next day
- **It gets in the way of enjoyment.** If you already love a hobby, logging it can make it feel like homework. Leave some things untracked

**Look Back Each Week**

Once a week, spend five minutes with your tracker:

- Which days did the habit happen, and which did it not?
- What was different on the missed days?
- Is the habit too big, or the cue too easy to miss?
- What one change will you try next week?

The marks are useful only if you learn from them.`,
      keyTakeaway: 'A tracker turns slow, invisible progress into something you can see and gives a small reward each day. Track the action rather than the result, keep it light, and stop when the number starts to matter more than the habit.',
      actionItem: 'Choose one habit to track. Pick the simplest method you will keep, put it where the habit happens, and mark today. Set a five-minute weekly look-back for the same day each week.',
    }
  },
  {
    id: 'mm-habits-013',
    title: 'The Goldilocks Rule - Optimal Challenge',
    type: 'concept',
    duration: 11,
    xpReward: 110,
    content: {
      overview: 'Learn to calibrate habit difficulty so you stay in the motivational sweet spot—not too easy to bore you, not too hard to discourage you.',
      mainContent: `**The Science of Motivation**

> "The Goldilocks Rule states that humans experience peak motivation when working on tasks that are right on the edge of their current abilities. Not too hard. Not too easy. Just right."

This principle explains why games are so addictive: they constantly adjust difficulty to match your skill level. When you get better, the game gets harder—keeping you in the zone of optimal challenge.

**The Flow State**

Psychologist Mihaly Csikszentmihalyi discovered that people experience deep satisfaction when they enter "flow"—a state of complete absorption in an activity. Flow occurs when:

- The challenge is approximately 4% beyond your current ability
- There's clear feedback on your performance
- You have complete focus on the task

Too easy → Boredom → Distraction
Too hard → Anxiety → Avoidance
Just right → Flow → Engagement

**Applying Goldilocks to Habits**

When habits are too easy, you lose interest. When they're too hard, you give up. The key is progressive difficulty:

**Week 1**: Read for 5 minutes
**Week 2**: Read for 10 minutes
**Week 3**: Read for 15 minutes
...and so on

Each step is a small stretch—manageable but not trivial.

**The Variable Reward Effect**

Beyond optimal challenge, variable rewards maintain interest. Slot machines are addictive because you never know exactly when you'll win. You can introduce variability to habits:

- Vary your workout routine
- Read different genres
- Practice different skills within your domain
- Take on slightly different challenges each day

The brain craves novelty. Small variations prevent staleness.

**The Boredom Problem**

> "The greatest threat to success is not failure but boredom."

At some point, every habit becomes routine. The initial excitement fades. Progress slows. This is when most people quit.

The professionals show up anyway. They've learned to work through boredom because they understand it's part of the process.

**Strategies for Combating Boredom**

1. **Focus on process mastery**: Find subtle improvements within the routine
2. **Add micro-challenges**: Beat yesterday's time, add one more rep
3. **Change the environment**: Same habit, different setting
4. **Track and review**: Turn it into a game with numbers
5. **Find a community**: Social accountability adds stakes

**The Mastery Paradox**

Mastery requires both consistency and novelty:
- Consistency to build foundational skills
- Novelty to maintain motivation

The solution is to keep the habit structure consistent while varying the content:
- Writers write every day but vary topics
- Athletes train consistently but vary workouts
- Musicians practice daily but vary pieces

**Calibrating Your Habits**

Every few weeks, assess your habits:
- Is this too easy? Am I just going through the motions?
- Is this too hard? Am I constantly dreading it?
- What small adjustment would make this more engaging?

The goal is to stay slightly outside your comfort zone—challenged but not overwhelmed.

**The 4% Rule of Improvement**

Research suggests that optimal challenge is about 4% beyond your current ability. This is enough to require effort but not enough to cause failure.

If you're succeeding 100% of the time, it's too easy.
If you're succeeding less than 50% of the time, it's too hard.
Aim for a success rate around 85-90%.`,
      keyTakeaway: 'Peak motivation occurs when you work on tasks at the edge of your current abilities—design habits that are challenging enough to engage you but not so hard that you quit.',
      actionItem: 'Evaluate one of your current habits: Is it too easy (boring) or too hard (frustrating)? Adjust it by one increment in the appropriate direction to find your Goldilocks zone.',
    }
  },
  {
    id: 'mm-habits-014',
    title: 'The Never Miss Twice Principle',
    type: 'concept',
    duration: 9,
    xpReward: 100,
    content: {
      overview: 'Master the critical distinction between missing a habit once (acceptable) and missing twice (habit-destroying)—the key to long-term consistency.',
      mainContent: `**The Inevitable Miss**

No one is perfect. You will miss habits. Life happens—illness, travel, emergencies, exhaustion. The question isn't whether you'll miss; it's what you do next.

> "The first mistake is never the one that ruins you. It is the spiral of repeated mistakes that follows. Missing once is an accident. Missing twice is the start of a new habit."

**One Miss vs. Two Misses**

Missing once has minimal impact:
- One missed workout doesn't destroy your fitness
- One unhealthy meal doesn't ruin your diet
- One skipped practice session doesn't erase your skill

Missing twice is the danger zone because:
- It starts a new pattern
- It breaks the identity ("I guess I'm not really a runner")
- It builds momentum in the wrong direction

**The Math of Consistency**

If you perform a habit 6 out of 7 days per week, you'll complete it 85% of the time. Over a year, that's 312 days—more than enough for significant results.

If you miss once and then twice more, you're suddenly at 50%. The compound effect now works against you.

**The Recovery Mindset**

When you miss a habit, your internal dialogue matters:

**Destructive thinking**:
- "I already ruined it, might as well skip today too"
- "What's the point? I can't be consistent"
- "I'll start fresh on Monday"

**Constructive thinking**:
- "That happened. Now I get back on track immediately"
- "One miss doesn't define me"
- "My job right now is to not miss again"

**Bad Days Require Reduced Expectations**

> "Lost days hurt you more than successful days help you."

On tough days, the goal isn't a perfect habit performance—it's just showing up. If you can't do your full workout, do a 5-minute version. If you can't write 1000 words, write one sentence.

A reduced habit is infinitely better than a skipped habit because it:
- Maintains the chain of identity
- Keeps the neural pathway active
- Prevents the "second miss" spiral

**The Emergency Reserve**

Pre-decide what your "minimum viable habit" looks like:
- Normal: 30 minutes of exercise
- Emergency: 5 minutes of stretching

- Normal: Write 1000 words
- Emergency: Write 1 sentence

- Normal: Full meditation session
- Emergency: Three deep breaths

This isn't lowering standards—it's building an unbreakable minimum.

**Recovery Speed as Skill**

The speed at which you recover from a miss is a skill itself. Elite performers aren't people who never fail—they're people who recover quickly.

Track not just your habit streaks but your "recovery speed":
- How quickly do you restart after a miss?
- Do you let one miss become two?
- Can you forgive yourself and move forward?

**The Compound Effect of Recovery**

Every time you recover quickly, you:
- Build the identity of someone who doesn't quit
- Train your brain that one miss is meaningless
- Strengthen your comeback muscle

Over years, this recovery skill becomes more valuable than the habit itself.

**The Simple Rule**

When life disrupts your habits, ask one question: "Can I at least avoid missing twice?"

That's it. Not perfection. Not catching up. Just don't miss twice.`,
      keyTakeaway: 'Missing once is an accident; missing twice starts a new habit—your job after any miss is simply to not miss again, even if that means doing the bare minimum.',
      actionItem: 'For each habit you track, define your "emergency minimum"—the smallest possible version you can do on your worst day. Write these down so you\'re prepared when difficult days come.',
    }
  },
  {
    id: 'mm-habits-015',
    title: 'Systems vs Goals Mindset',
    type: 'challenge',
    duration: 14,
    xpReward: 150,
    content: {
      overview: 'How goals and systems fit together: why the daily routine matters more than the target for getting and keeping results, and where goals still help.',
      mainContent: `**Goals and Systems**

A goal is a result you want: clear the bank exam, run a half marathon, save ₹5 lakh for a down payment. A system is what you do, day after day, that tends to produce results: the study routine, the training plan, the automatic transfer on salary day.

Many people, from sports coaches to business writers to habit writers such as James Clear, have argued that we pay too much attention to the first and too little to the second. At the same time, research by the psychologists Edwin Locke and Gary Latham found that specific, challenging goals often improve performance. Both can be true. This lesson is about how the two fit together.

**Where Goals Fall Short**

**1. A goal does not say what to do today**
"Do well in the boards" is the same on day 1 and day 200. It does not say which chapter to open this evening. A system does.

**2. Everyone in the race has the same goal**
Every candidate in the exam hall wanted to pass. What separated them was mostly what they did in the months before.

**3. Reaching a goal can end the effort**
People train hard for a marathon, then stop running. They diet for a wedding, then the weight comes back. When the goal is met, the reason to keep going disappears, unless there is a routine underneath.

**4. Happiness gets postponed**
"I'll relax once I get the promotion" puts satisfaction on hold, and the next goal is usually waiting. A system lets you feel good about today's work, whatever the result.

**5. Missing a goal can feel like total failure**
Miss the target by a little and the whole effort can feel wasted, even if you improved a lot. A system judged by "did I do it?" is kinder and more honest.

**What a System Looks Like**

| Goal | System |
|------|--------|
| Lose 8 kg | Home-cooked dinners on weekdays and a 30-minute walk after |
| Write a book | 500 words before work, five days a week |
| Grow a home bakery | Ask two customers for feedback each week, test one new item each month |
| Run a half marathon | A training plan with three runs a week, building slowly |

The goal says where you want to go. The system is how you travel, and it keeps going after you arrive.

**Where Goals Still Help**

Goals are not useless:
- They give **direction**, so you know which system to build
- They give a **deadline**, which can focus effort
- They give a **check**, so you can see whether the system is working

A useful pattern: set the goal, design the system, then put most of your attention on the system, looking back at the goal now and then to see if you are on course.

**Linking It to Identity**

This ties back to the identity lesson at the start of this level:
- Goal: "I want to run a half marathon"
- System and identity: "I'm someone who runs three times a week"

The second keeps going after race day, because running has become part of who the person is.

**Building Your System**

1. **Name the result you want**
2. **Picture the person who gets it.** What do they do every day or week?
3. **Write down that routine** in specific terms: what, when, where
4. **Make it small enough to keep** in a bad week
5. **Measure whether you followed it,** not only whether the result has arrived
6. **Review every month or so,** and change the routine if it is not moving you towards the goal

**Example: Saving for a Home**

- Goal only: "I want to save ₹5 lakh in three years"
- With a system: "On salary day, an automatic transfer moves a fixed amount into a recurring deposit before I can spend it. Once a month I spend ten minutes checking where the rest went."

If the goal is reached, the habit of saving remains. If income rises, the transfer can rise with it.

**A Caution**

A system with no check can drift. You can follow a routine faithfully for a year and get nowhere if it is the wrong routine. That is what the occasional look at the goal is for.

**The Questions to Ask**

Instead of only asking "Have I reached my goal?", ask:
- Did I follow my system this week?
- Is it moving me in the right direction?
- Is it a routine I could keep for years?`,
      keyTakeaway: 'A goal names the result; a system is the routine that gets you there and keeps going after you arrive. Use the goal for direction and checks, and put most of your daily attention on the system.',
      actionItem: 'Choose one goal you are working towards. Write the system that would get you there: what you will do, when and where, small enough to keep in a bad week. For the next month, tick off each day you follow it.',
    }
  }
];
