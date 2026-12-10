// Tarot readings in English (same order as tarot-data.js).
// Major 22: [keyword, reading, reversed keyword, reversed reading, picture meaning]
// Minor: [keyword, reading, reversed keyword, reversed reading, picture meaning] for Ace..King of each suit
(function () {
  const MAJOR = [
    ['New beginnings', 'Start the thing you have been putting off, and keep it light. A pleasant surprise is waiting.', 'Recklessness', 'Jumping in unprepared may waste the trip. Check once more before you set out.', 'A traveler at the cliff edge under the sun, a bundle on a stick: a fearless new start'],
    ['Talent and opportunity', 'A day to use every skill you have. One well-chosen word can open a door.', 'Misused talent', 'Words go astray easily today. Show it with actions instead.', 'Infinity above the head, a star-tipped wand, tools on the table: the power of your talents'],
    ['Intuition', 'Look beneath the surface. The quiet feeling that rises in you is the answer.', 'Clouded intuition', 'A busy mind blurs your judgment. It is fine to wait a day on big decisions.', 'A crescent moon between a black and a white pillar: hidden wisdom and intuition'],
    ['Abundance', 'Warm, generous energy surrounds you. Share something good and it comes back as luck.', 'Over-giving', 'Spending or caring too much can wear you out. Look after yourself first today.', 'The Venus sign and two hearts: love, abundance and warm care'],
    ['Stability and leadership', 'Stick to the plan and results will follow. Keep your center steady.', 'Stubbornness', 'Insisting on your own way causes clashes. One step back wins you more.', 'A crown and a royal orb: order, responsibility and a firm center'],
    ['Guidance', 'Advice from someone you trust lights the way. Keep your ears open.', 'Stuck in the mold', 'Trust your own thinking over others today. The set path is not the only answer.', 'Two crossed keys: tradition, teaching and trustworthy advice'],
    ['Love and choice', 'Choose where your heart leads. A good connection is close by.', 'Hesitation', 'Weighing everything may make you miss it. If you have decided, say so honestly.', 'Two hearts overlapping in light: love and a choice that follows the heart'],
    ['Moving forward', 'A good day to speed up. Do not hesitate, push ahead.', 'Lost direction', 'Plenty of energy, but the direction wobbles. Narrow it down to one goal.', 'A star-canopied chariot on two wheels: moving forward by will'],
    ['Gentle persistence', 'Gentle persistence beats brute force. Do not rush and it all works out.', 'Low confidence', 'Do not push yourself too hard. Small wins build strength.', 'A warm heart under the infinity sign: the strength of gentleness'],
    ['Reflection', 'Take some time alone and the answer appears. It is okay to rest.', 'Isolation', 'Do not carry it all alone. Talk to someone close to you.', 'A staff and a star lantern: lighting your own way to the answer'],
    ['Turning point', 'The tide is turning today. The wheel of luck is spinning your way.', 'Bad timing', 'The timing is a little off today. Do not rush, wait for the next wave.', 'An eight-spoked wheel and four stars: fate turning and the flow changing'],
    ['Balance', 'Judge fairly and you will lose nothing. Keep your promises.', 'Unfairness', 'If something feels unfair, sort out the facts calmly before the feelings.', 'Balanced scales: fairness and balance'],
    ['A new perspective', 'Pause and look at it upside down, and a new path appears.', 'Waiting in vain', 'Waiting alone will not change it. Move even one small thing.', 'A figure hanging upside down with a halo: insight from stopping and seeing differently'],
    ['Endings and new starts', 'Clear out the old and the new can come in. An ending is a beginning.', 'Clinging on', 'Holding on to what is over keeps the new out. Practice letting go.', 'The sun rising between two towers over a flowing river: a new start after an ending'],
    ['Harmony', 'Moderation is the secret. Find the balance and everything runs smoothly.', 'Imbalance', 'Easy to tip to one side today. Eat and spend in moderation!', 'Water flowing between two cups: blending and harmony'],
    ['Beware temptation', 'Watch out for sweet temptations. No impulse buying today!', 'Breaking free', 'A chance to break a habit that binds you. Skip it just once today.', 'Chain links and red horns: temptation and attachment that are hard to escape'],
    ['Sudden change', 'Even if the unexpected happens, it passes quickly. Stay flexible and it becomes a chance.', 'Delayed change', 'Problems you avoided start to show. Fix them while they are small.', 'A tower and crown struck by lightning: sudden change'],
    ['Hope', 'A light of hope shines on what you wished for. Make a wish.', 'Disappointment', 'High hopes may leave you let down. Hope is not gone, wait a little longer.', 'One big star and seven small stars over calm water: hope and healing'],
    ['Vague worries', 'Most vague worries never happen. Check the facts, then move.', 'Fog lifting', 'Confusing things slowly become clear. Hidden facts may come to light.', 'A crescent moon, falling drops and a path between two towers: hazy fears and imagination'],
    ['Success and joy', 'A bright, lively day. Everything you touch goes smoothly.', 'Briefly cloudy', 'The sun is still behind the clouds. Joy is just arriving a little late.', 'A smiling sun: bright success and joy'],
    ['Rising again', 'Bring back what you put aside and good news will follow.', 'Self-blame', 'Do not dwell on past mistakes. Forgive yourself and rise again.', 'A trumpet and banner shining with light: answering the call and rising again'],
    ['Completion', 'Something wraps up beautifully. There will be cause to celebrate.', 'Unfinished', 'You are almost there, one last step remains. See it through.', 'A star in a laurel wreath and stars in four corners: completion and achievement'],
  ];

  const MINOR = {
    wands: [
      ['A spark of passion', 'Energy to start something new is rising. Write down your ideas right away.', 'Delayed start', 'The will is there but the fire will not catch. A bit more preparation and it will blaze.', 'passion to begin'],
      ['Planning', 'Time to look further ahead. Make your next plan concrete.', 'Hesitating', 'You hesitate to leave the familiar. Take one small step.', 'planning ahead'],
      ['Expansion', 'The seeds you sowed are growing toward fruit. Good news may come from afar.', 'Delay', 'What you are waiting for is a little late. Stay calm and look at other paths too.', 'widening opportunity'],
      ['Celebration', 'A relaxed, happy day. Share a small celebration with people close to you.', 'Broken plans', 'Meetings and plans may fall through. Keep expectations low and enjoy it lightly.', 'joy and stability'],
      ['Competition', 'Opinions clash today. Treat it as friendly competition, not a fight.', 'Settling conflict', 'A chance to settle a quarrel you avoided. Speak calmly and it resolves.', 'competition and clashes'],
      ['Victory', 'Your effort is recognized today. Accept the praise with ease.', 'Unrecognized', 'You may feel unappreciated. Praise yourself first.', 'victory and recognition'],
      ['Holding your ground', 'Time to defend your place. Say what you believe is right.', 'Worn out', 'You are tired from holding off too much alone. It is fine to ask for help.', 'the courage to hold on'],
      ['Swift progress', 'Things move fast. Messages and news may arrive all at once.', 'Crossed wires', 'Rushing causes mix-ups. Check once more before you send.', 'swift news and progress'],
      ['Vigilance', 'You are nearly there. Hold on a little longer and you will make it.', 'Over-suspicion', 'Too much worry is draining you. It is okay to let some of it go.', 'the last stretch of patience'],
      ['Heavy load', 'A heavy day with a lot on your plate. Drop what you can first.', 'Putting it down', 'Time to share the load you carried alone. Asking is a skill too.', 'heavy responsibility'],
      ['Exciting news', 'Curiosity brings luck. Learn or try something new.', 'Scattered', 'Dabbling in everything leaves things unfinished. Finish just one.', 'curiosity and fresh news'],
      ['Adventure', 'Time to move boldly. Push ahead with what you were unsure about.', 'Impatience', 'Hurrying causes mistakes. Check the direction before you go.', 'a passionate charge'],
      ['Confidence', 'Your bright, confident manner draws people in. Approach first.', 'Jealousy', 'Comparing yourself drains your energy. Focus on your strengths.', 'warm confidence'],
      ['Leadership', 'Lead the way and people will follow. Think big.', 'Going it alone', 'Deciding alone breeds resistance. Listen to others too.', 'vision and leadership'],
    ],
    cups: [
      ['New feelings', 'A day when your heart fills with warmth. A good connection or a moving moment is coming.', 'Dry heart', 'Your heart feels dry. Give yourself a small gift.', 'overflowing love'],
      ['Connection', 'You grow closer to someone you click with. Say thank you.', 'Mixed feelings', 'A small misunderstanding may cause distance. Smile and speak first.', 'hearts in tune'],
      ['Friendship', 'Joy grows when shared with friends. Make a fun plan.', 'Too much fun', 'Too much play is tiring. Enjoy in moderation today.', 'friendship and celebration'],
      ['Boredom', 'Easy to feel blasé about what you have. Do not miss the chance in front of you.', 'New interest', 'Something breaks the boredom. Listen to new offers.', 'an easily missed chance'],
      ['Regret', 'Looking only at what spilled hurts. Turn around and there are cups still standing.', 'Getting back up', 'You can shake off regret and rise again. Be thankful for what remains.', 'sorrow and remaining hope'],
      ['Memories', 'Old friends and memories come back pleasantly. A welcome message may arrive.', 'Stuck in the past', 'Missing the past makes you miss today. Enjoy the here and now.', 'innocent memories and kindness'],
      ['Imagination', 'Many options lie before you. Do not just dream, pick one.', 'Facing reality', 'You wake from false hopes and see reality. Now is the time to sort things out.', 'dreams and illusions'],
      ['Moving on', 'Let go of what no longer moves your heart. A new road is waiting.', 'Stay or go', 'You are torn between leaving and staying. Ask what your heart truly wants.', 'leaving to find something deeper'],
      ['Wish fulfilled', 'What you hoped for may come true. Celebrate freely.', 'Greed', 'Wanting more blocks contentment. Count what you already have.', 'contentment and a wish come true'],
      ['Happiness', 'Warm time with family or loved ones. A day full of laughter.', 'Hurt between close ones', 'The closer we are, the more small hurts pile up. Say one kind word today.', 'warm happiness'],
      ['Sweet news', 'A pleasant message or something cute happens. Keep your heart open.', 'Mood swings', 'Small things stir you up. Do not overthink it.', 'unexpected sweet news'],
      ['Romance', 'Heartfelt offers are exchanged. A good day to show your true feelings.', 'Empty promises', 'Words may run ahead of actions. Promise carefully.', 'a messenger of the heart'],
      ['Empathy', 'You understand others well today. Your warm comfort gives strength.', 'Overwhelmed', 'Taking on others\' feelings can wear you out. Care for your own heart too.', 'deep empathy and intuition'],
      ['Generosity', 'Stay calm when things wobble and it all works out.', 'Only enduring', 'Holding it all in may make you burst. Let your honest feelings out bit by bit.', 'an unshaken heart'],
    ],
    swords: [
      ['Clarity', 'Your mind clears and the answer sharpens. A good day to decide.', 'Confusion', 'Tangled thoughts make judging hard. Writing it down helps.', 'clear thinking and decision'],
      ['Putting off a choice', 'You are delaying a decision. Look at the facts and the answer appears.', 'Decision', 'Time to settle what you have long hesitated over. Choosing one side brings peace.', 'a mind avoiding a decision'],
      ['Heartache', 'You may hear hurtful words. Do not hide the pain, soothe it.', 'Healing', 'The wound slowly heals. It is fine to let the past flow away.', 'sorrow and hurt'],
      ['Rest', 'You need a pause to regain strength. Rest well today.', 'Moving again', 'You have rested enough. Start again slowly.', 'rest for recovery'],
      ['Conflict', 'Avoid fights where even winning leaves nothing. Stepping back pays today.', 'Making up', 'The quarrel ends and a chance to reconcile comes. Reach out first.', 'a bitter victory'],
      ['Moving on', 'You leave a hard place for calmer waters. Things slowly improve.', 'Stuck in place', 'You want to leave but your feet are tied. Do not rush, wait for the moment.', 'the road getting better'],
      ['Cleverness', 'Tact and wit are needed today. But always stay honest.', 'Found out', 'What you hid may come out. Being honest is best.', 'wit and caution'],
      ['Feeling trapped', 'It may feel blocked, but the exit is closer than you think. Change your view.', 'Release', 'The ties you made yourself come loose. Drop the fear and the way appears.', 'a fence of your own making'],
      ['Worry', 'Worries keep you up at night. Once you try, it is better than you thought.', 'Easing worries', 'Heavy worries slowly lift. Talk to someone you trust.', 'troubles of the night'],
      ['Rock bottom', 'This is the bottom; it cannot get worse. Only up from here.', 'Recovery begins', 'The hardest part is over. Gently gather your body and mind.', 'an ending and the dawn'],
      ['Curiosity', 'Ask and look into what you wonder about and you will find useful information.', 'Slip of the tongue', 'Speaking too fast breeds misunderstanding. Listening wins today.', 'sharp curiosity'],
      ['Quick action', 'Turn thoughts into action now. Moving fast puts you ahead.', 'Hasty words', 'Rushed words and moves cause clashes. Take a breath first.', 'quick action'],
      ['Clear head', 'Judge by facts, not feelings, and you will be right. It is fine to speak plainly.', 'Sharp tongue', 'Even right words hurt when said coldly. Soften your tone.', 'clear, cool judgment'],
      ['Good judgment', 'Fair, logical judgment shines. A good day for important decisions.', 'Coldness', 'Only weighing right and wrong loses people. Mind their hearts too.', 'reason and fair judgment'],
    ],
    pentacles: [
      ['New opportunity', 'A good seed enters your money or work. Treasure even small chances.', 'Missed chance', 'A good chance may slip by. Check your numbers carefully.', 'a real new opportunity'],
      ['Juggling', 'You have to keep several things going at once. Stay flexible and you will manage.', 'Overwhelmed', 'Overlapping schedules feel like too much. Set priorities and do one at a time.', 'flexible balance'],
      ['Teamwork', 'Your skill shines when working together. Your craft is recognized today.', 'Out of sync', 'Teamwork creaks. Clear roles will fix it.', 'cooperation and craft'],
      ['Saving', 'A good day to save and collect. Cut spending a little.', 'Stinginess', 'Grip too tight and you lose more. More comes in when you share.', 'the wish to keep'],
      ['Hardship', 'Money may be tight or you may feel lonely. Help is close at hand.', 'Getting better', 'The hard times are passing. Accept help and you recover faster.', 'hardship and help nearby'],
      ['Sharing', 'Giving and receiving flow well. What you give comes back someday.', 'Lopsided ties', 'A one-sided relationship is tiring. Check that it is fair both ways.', 'giving and sharing'],
      ['Patience', 'What you tended is growing. Wait a little longer for the harvest.', 'Impatience', 'Slow results feel frustrating. Review your method and a way appears.', 'waiting for the harvest'],
      ['Steady work', 'Keep at it step by step and your skill builds. Focus and things go well.', 'Sloppiness', 'Rushing causes mistakes. Care and detail are your luck today.', 'diligent effort'],
      ['Comfort', 'Time to enjoy the fruits of your effort. Allow yourself a small luxury.', 'Showing off', 'Spending to impress is soon regretted. Go for substance.', 'ample ease'],
      ['Plenty', 'What you have built over time supports you well. Good luck for family and money.', 'Family money troubles', 'Money may cause friction with people close to you. Talk it through early.', 'lasting abundance'],
      ['Learning', 'A good day to learn something new. A little study becomes big capital.', 'Laziness', 'Plans but no action. Do just one thing today.', 'learning and diligence'],
      ['Diligence', 'Slow but sure today. See your task through to the end.', 'Standing still', 'Too much caution keeps you in place. Move a little.', 'slow but sure steps'],
      ['Caring', 'A day to look after things practically. Make your body and home comfortable.', 'Over-worrying', 'Too much to look after wears you out. Do not forget to care for yourself.', 'warm homemaking and care'],
      ['Wealth', 'Your practical sense shines. Solid results in money and work.', 'Chasing money', 'Chasing only money may cost you something precious. Keep the balance.', 'stable wealth and success'],
    ],
  };
  // Suit object names used in picture descriptions, and court card symbols
  const THING = { wands: 'wand', cups: 'cup', swords: 'sword', pentacles: 'coin' };
  const COURT_PIC = { P: 'A small figure', N: 'A shield', Q: 'A round crown', K: 'A pointed crown' };
  const plural = { wand: 'wands', cup: 'cups', sword: 'swords', coin: 'coins' };
  const RANK_LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'P', 'N', 'Q', 'K'];

  const list = [];
  for (let i = 0; i < 22; i++) {
    const [key, text, keyRev, textRev, pic] = MAJOR[i];
    list.push({ key, text, keyRev, textRev, pic });
  }
  ['wands', 'cups', 'swords', 'pentacles'].forEach(suit => {
    MINOR[suit].forEach(([key, text, keyRev, textRev, meaning], ri) => {
      const thing = THING[suit], label = RANK_LABELS[ri];
      const pic = ri >= 10 ? `${COURT_PIC[label]} and a ${thing}: ${meaning}`
        : ri === 0 ? `One shining ${thing}: ${meaning}` : `${ri + 1} ${plural[thing]}: ${meaning}`;
      list.push({ key, text, keyRev, textRev, pic });
    });
  });
  window.TAROT_DATA_EN = { list };
})();
