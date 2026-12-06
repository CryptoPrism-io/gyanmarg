import type { PathwayLevel } from '@/types';
import { negotiationExpandedLessons } from './negotiation-expanded';
import { fbiFAdvancedNegotiationLessons } from './negotiation-fbi-advanced';

/**
 * Negotiation & Influence Pathway
 * 46 lessons covering FBI tactics, fundamentals, strategies, career negotiations, and everyday negotiations
 */
export const negotiationPathway: PathwayLevel[] = [
  {
    id: 'neg-level1',
    title: 'Level 1: FBI Negotiation Tactics',
    description: 'Learn the techniques that save lives',
    icon: '🎯',
    color: 'purple',
    unlockRequirement: 0,
    lessons: [
      {
        id: 'neg-intro',
        title: 'What Hostage Negotiators Learned',
        type: 'intro',
        duration: 10,
        xpReward: 50,
        content: {
          overview: 'People who talk others out of hostage situations learned that feelings drive deals. This module starts there.',
          mainContent: `**Feelings First, Numbers Second**

Hostage negotiators work where a bad deal can cost a life. They found that the side who listens best usually beats the side with the cleverest argument. That holds when selling a bike too.

**The Core Insight:**
People decide with their feelings and explain with logic afterwards. If the other person feels unheard, no argument will reach them.

**Why Meeting in the Middle Can Fail:**
- You ask ₹50,000 for your old bike; the buyer offers ₹30,000
- "Let's meet at ₹40,000"
- It sounds fair, but:
  - Their ₹30,000 may have been set low on purpose
  - ₹40,000 may have been their target all along
  - Neither of you learned what the other actually needed

**A Better Way:**
- Find out what they really need (maybe the bike this week)
- Look for things that cost you little and matter to them
- Grow what is on the table before you split it
- Make them feel heard

**The Sign You Got Through:**
When you sum up their view and they say "Yes, exactly" or "That's right", they feel understood. "You're right" is different: it often means "please stop talking".

**The Goal:**
Each negotiation is a chance to find out what the other side really wants. It is often not what they asked for first.`,
          keyTakeaway: 'Deals turn on feelings: make the other side feel understood before you argue for your number.',
          actionItem: 'In your next conversation, try to get someone to say "that\'s right" by summarizing their position.',
        },
      },
      {
        id: 'neg-mirroring',
        title: 'Tactical Empathy & Mirroring',
        type: 'concept',
        duration: 12,
        xpReward: 100,
        content: {
          overview: 'The two techniques that work in every negotiation.',
          mainContent: `**Tactical Empathy**

It's not about agreeing - it's about understanding.

**The Formula:**
1. Identify their emotion
2. Label it out loud
3. Wait for confirmation

**Labeling Phrases:**
- "It seems like..."
- "It sounds like..."
- "It looks like..."

**Example:**
Them: "Your price is way too high!"
You: "It seems like you're under a lot of budget pressure."
Them: "Yeah, exactly! My boss will kill me if I go over..."

Now you understand the REAL issue.

**Mirroring: The Simplest Technique**

Just repeat the last 1-3 words they said, with an upward inflection.

**Example:**
Them: "We can't do this project right now."
You: "Can't do it right now?"
Them: "Well, not with our current resources. We'd need more staff."
You: "More staff?"
Them: "Yeah, specifically someone with Python experience..."

**Why Mirroring Works:**
- Makes them feel heard
- Encourages elaboration
- Buys you thinking time
- Reveals hidden information
- Requires zero preparation

**Advanced Move: Mirror + Label**
"Can't do it right now? It sounds like there might be some resource constraints..."

This combination is incredibly powerful.`,
          keyTakeaway: 'Mirroring (repeating last words) and labeling (naming emotions) make people feel understood.',
        },
      },
      {
        id: 'neg-calibrated',
        title: 'Calibrated Questions',
        type: 'concept',
        duration: 10,
        xpReward: 100,
        content: {
          overview: 'Questions that give you control while making them feel in charge.',
          mainContent: `**Calibrated Questions: Your Secret Weapon**

These are open-ended questions that start with "How" or "What" (never "Why").

**Why Not "Why"?**
"Why did you do that?" sounds accusatory.
"What made you do that?" sounds curious.

**The Power Questions:**

**When they make a demand:**
"How am I supposed to do that?"
(Makes them solve their own problem)

**When negotiating price:**
"What would it take to make this work?"
(Puts the ball in their court)

**When they're resisting:**
"What's the biggest challenge you're facing?"
(Uncovers the real issue)

**When closing:**
"How would you like to proceed?"
(Assumes agreement, lets them choose path)

**The Magic Question:**
"How can I help make this better for us?"
- Collaborative ("us")
- Asks for their input
- Positions you as helpful
- Gets them invested in solution

**Calibrated Questions in Salary Negotiation:**
- "What does success look like in this role?"
- "How do you see this position evolving?"
- "What would top performance be rewarded with?"
- "How can I earn more responsibility?"

Notice: No direct demands. Just curious questions that lead them to your desired outcome.`,
          keyTakeaway: 'Calibrated "How" and "What" questions give you control while making them feel in charge.',
          actionItem: 'Replace your next 3 "Why" questions with "What made you..." versions.',
        },
      },
    ],
  },
  {
    id: 'neg-level2',
    title: 'Level 2: The Language of Persuasion',
    description: 'Master the language of persuasion',
    icon: '💬',
    color: 'pink',
    unlockRequirement: 2,
    lessons: [
      {
        id: 'neg-words',
        title: 'It\'s Not What You Say...',
        type: 'concept',
        duration: 10,
        xpReward: 75,
        content: {
          overview: 'Frank Luntz discovered that small word changes create massive perception shifts.',
          mainContent: `**Words That Work: The Science of Language**

Frank Luntz tested thousands of word choices. Small changes = big differences.

**Real Examples That Changed History:**

**"Death Tax" vs "Estate Tax"**
- Estate Tax: 60% support keeping it
- Death Tax: 70% want to repeal it
- Same policy, different name, opposite reactions

**"Climate Change" vs "Global Warming"**
- Global Warming sounds urgent
- Climate Change sounds natural
- The term shift changed the debate

**"Drilling for Oil" vs "Exploring for Energy"**
- Drilling: Negative, destructive image
- Exploring: Positive, adventurous image

**The 10 Rules of Effective Language:**

1. **Simplicity** - Use small words
2. **Brevity** - Use short sentences
3. **Credibility** - Be believable
4. **Consistency** - Repeat your message
5. **Novelty** - Say it fresh
6. **Sound** - Words should sound good
7. **Aspiration** - Paint a vision
8. **Visualization** - Create pictures
9. **Questioning** - Ask, don't tell
10. **Context** - Frame matters most

**Power Words:**
- "Imagine" - Opens minds
- "Because" - Creates compliance (Xerox study: 94% vs 60%)
- "You" - Makes it personal
- "New" - Triggers attention
- "Free" - Irrational pull
- "Instantly" - Satisfies impatience`,
          keyTakeaway: 'The words you choose shape how people think. Small changes in language create massive shifts in perception.',
        },
      },
    ],
  },
  {
    id: 'neg-level3',
    title: 'Level 3: Advanced Negotiation Mastery',
    description: 'Master tactics, handle difficult negotiations, and negotiate your career',
    icon: '🤝',
    color: 'indigo',
    unlockRequirement: 500,
    lessons: negotiationExpandedLessons,
  },
  {
    id: 'neg-level4',
    title: 'Level 4: FBI Advanced Tactics',
    description: 'Master Chris Voss\'s advanced techniques: Accusation Audits, Ackerman Model, Black Swans, and more',
    icon: '🔥',
    color: 'red',
    unlockRequirement: 2000,
    lessons: fbiFAdvancedNegotiationLessons,
  },
];

export default negotiationPathway;
