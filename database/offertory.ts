export type OffertoryReference = {
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
  comment: string;
  talkPoints: string[];
};

export const OFFERTORY_REFERENCES: OffertoryReference[] = [
  {
    book: 'Leviticus', chapter: 22, verseStart: 29,
    comment: 'An offering brought "at your own will" is to be given willingly, not grudgingly; the attitude of the giver matters as much to God as the gift itself.',
    talkPoints: [
      'God asked for a thanksgiving offering given "at your own will" — not under pressure, not to look holy.',
      'This Sabbath, the question is not "how much," but "is my heart free while I give?"',
      'Invite: bring what you can with thanks, not with guilt. A willing gift is the offering God asked for.',
    ],
  },
  {
    book: 'Deuteronomy', chapter: 16, verseStart: 17,
    comment: 'Giving is proportional, not identical: "according to the blessing of the Lord your God which He has given you." God asks in proportion to what He has already provided, never more.',
    talkPoints: [
      'Israel was not told to match the neighbor’s gift. Each person gave according to the blessing they had already received.',
      'Some of us have been blessed with much this year; some are walking through a tight season. God sees both.',
      'Invite: give in proportion to what God has placed in your hands — not what someone else can give.',
    ],
  },
  {
    book: 'Psalms', chapter: 24, verseStart: 1,
    comment: 'Before any appeal for giving comes this foundation: everything already belongs to God. What we return in tithes and offerings was never fully ours to begin with; we are stewards, not owners.',
    talkPoints: [
      'Before we talk about an offering, the psalm settles ownership: the earth is the Lord’s, and everything in it.',
      'Tithe and offering are not God asking for a slice of “our” money. We are handing back what was His first.',
      'Invite: give as a steward returning the Owner’s goods — with open hands, not clenched ones.',
    ],
  },
  {
    book: 'Psalms', chapter: 96, verseStart: 7,
    comment: 'Bringing an offering is placed alongside ascribing God glory and strength; giving is an act of worship, not merely a financial transaction.',
    talkPoints: [
      'This verse puts giving in the same breath as giving God glory. The offering is worship, not a church bill.',
      'When the plate or the envelope comes, we are not paying for a service. We are ascribing worth to God.',
      'Invite: let this gift be worship — as real as the hymn we just sang.',
    ],
  },
  {
    book: 'Proverbs', chapter: 29, verseStart: 18,
    comment: 'Where there is no vision (no clear sense of God\'s mission), people (and their giving) drift. Supporting the church\'s work keeps that vision, and our part in it, alive.',
    talkPoints: [
      'Without a clear vision of God’s work, people — and their giving — lose direction.',
      'Your offering this morning funds Sabbath School, evangelism, care for the poor, and the mission you just heard about.',
      'Invite: give so this church does not lose the vision God has set in front of us.',
    ],
  },
  {
    book: 'Proverbs', chapter: 3, verseStart: 9, verseEnd: 10,
    comment: 'Honoring God with the "firstfruits," not the leftovers, reverses the usual order; God is provided for first, and the promise attached is abundance, not lack.',
    talkPoints: [
      'Firstfruits means God is honored from the first portion, not from whatever is left on Sunday night.',
      'The promise in these verses is not a lottery ticket. It is that God is not outdone when we put Him first.',
      'Invite: if you have not yet set aside God’s portion this week, do it first — then trust Him with the rest.',
    ],
  },
  {
    book: 'Haggai', chapter: 2, verseStart: 8,
    comment: '"The silver is Mine, and the gold is Mine" — a direct reminder that God does not need our money for His sake; He invites our giving for the sake of our own hearts and His work.',
    talkPoints: [
      'God is not fundraising because Heaven is broke. Silver and gold are already His.',
      'He invites us to give because our hearts follow our treasure — and because His work on earth still uses willing people.',
      'Invite: give not as if God needs rescuing, but as people whose hearts He is still shaping.',
    ],
  },
  {
    book: 'Malachi', chapter: 3, verseStart: 10,
    comment: 'The only place in Scripture where God says "test Me," tied specifically to bringing the whole tithe. Faithful giving is met with a promised blessing "poured out" beyond capacity to contain.',
    talkPoints: [
      'This is the one place God says, “Test Me” — and it is about bringing the whole tithe into His house.',
      'Tithe is not a tip. It is returning the tenth He already claimed, so there is food in His house.',
      'Invite: if you have been holding the tithe back, this is a chance to take God at His word.',
    ],
  },
  {
    book: 'Matthew', chapter: 6, verseStart: 20, verseEnd: 21,
    comment: 'Treasure in heaven cannot rust or be stolen. Jesus ties the heart directly to where treasure is placed; giving toward God\'s work is one way of relocating the heart itself.',
    talkPoints: [
      'Jesus is blunt: your heart will live where you park your treasure.',
      'Money stored only on earth rusts, gets stolen, or quietly owns us. Treasure placed in God’s work travels with you.',
      'Invite: let this offering move a piece of your heart toward heaven — not just a piece of paper into a bag.',
    ],
  },
  {
    book: 'Luke', chapter: 21, verseStart: 3, verseEnd: 4,
    comment: 'The widow\'s two small coins outweighed the large gifts of the wealthy in Christ\'s eyes, because she gave "all her livelihood." God measures giving by sacrifice and trust, not by amount.',
    talkPoints: [
      'Jesus watched the rich give large amounts — then He stopped the lesson on a widow’s two coins.',
      'Heaven’s measure is not the total on the envelope. It is what it cost you, and whether you still trusted God afterward.',
      'Invite: if your gift is small in human eyes but large in your life, you are in good company this morning.',
    ],
  },
  {
    book: 'John', chapter: 3, verseStart: 16,
    comment: 'The pattern for all Christian giving: God so loved that He gave His only Son. Every offering we bring is a small echo of the ultimate gift already given to us.',
    talkPoints: [
      'The gospel begins with a Giver: God loved, so God gave — His Son, not spare change.',
      'Every offering we bring is a small echo of that gift, never a payment for it.',
      'Invite: give because you have already been given to — love answering love.',
    ],
  },
  {
    book: '2 Corinthians', chapter: 9, verseStart: 7,
    comment: 'Not "grudgingly, or of necessity"; the manner of giving matters as much as the measure. "God loves a cheerful giver," one who gives freely because the heart has already decided.',
    talkPoints: [
      'Paul forbids two kinds of giving: the grudging gift and the pressured gift.',
      'God loves a cheerful giver — someone whose heart decided before the plate arrived.',
      'Invite: decide now, quietly, what you will give with joy. Then give that, and no more under guilt.',
    ],
  },
  {
    book: '2 Corinthians', chapter: 8, verseStart: 12,
    comment: 'God accepts a gift "according to what one has," not according to what one lacks. Willingness, not wealth, is the measure of an acceptable offering.',
    talkPoints: [
      'God does not grade your offering against a salary you do not have.',
      'If the willingness is there, the gift is accepted according to what you actually have.',
      'Invite: bring a willing gift from what is in your hand today — that is enough for God.',
    ],
  },
  {
    book: 'Ephesians', chapter: 2, verseStart: 10,
    comment: 'We are God\'s "workmanship, created... for good works" — giving is one of the good works He has already prepared for us to walk in, part of the purpose of the new life in Christ.',
    talkPoints: [
      'You are not an accident with a wallet. You are God’s workmanship, created for good works He already prepared.',
      'Giving to His mission is one of those prepared works — part of the new life, not an extra hobby.',
      'Invite: walk in that purpose this morning. Let this offering be one of the good works you were made for.',
    ],
  },
  {
    book: 'James', chapter: 1, verseStart: 17,
    comment: 'Every good gift comes down "from the Father of lights," who does not change. Our giving is simply a grateful response, returning a portion of what was always a gift from Him first.',
    talkPoints: [
      'Payday, health, a meal, a child — James says every good gift came down from the Father of lights.',
      'He does not change. The God who provided last month is the same God we trust with this offering.',
      'Invite: give as a thank-you note, not as a bribe. We are returning a piece of what already came from Him.',
    ],
  },
  {
    book: 'Psalms', chapter: 116, verseStart: 12,
    comment: '"What shall I render to the Lord for all His benefits toward me?" Giving flows from gratitude for what God has already done; it is a response to grace, not a payment for it.',
    talkPoints: [
      'The psalmist is stuck in a good way: how do you repay a God who has already loaded you with benefits?',
      'You cannot settle the bill. You can answer with worship — and part of that worship is a gift.',
      'Invite: think of one benefit God has given you this week, and let this offering be your “thank You.”',
    ],
  },
  {
    book: 'Exodus', chapter: 25, verseStart: 2,
    comment: 'The very first offering instructions in Scripture set the standard: gifts gathered "willingly, with his heart," not by requirement, mark the character of giving from Israel\'s earliest worship onward.',
    talkPoints: [
      'The first offering God ever asked Israel to collect had one filter: take it only from a willing heart.',
      'The tabernacle was built with gifts nobody was forced to bring. That is still God’s preferred material.',
      'Invite: if your heart is willing, bring it. If it is not yet, ask God to make it willing — then give.',
    ],
  },
  {
    book: 'Deuteronomy', chapter: 8, verseStart: 18,
    comment: 'A warning wrapped inside a reminder: it is God who gives "the power to get wealth," so that His covenant, not our own strength, gets the credit for what we then have to give.',
    talkPoints: [
      'Moses warns a successful people: do not say “my power earned this.” God gives the power to get wealth.',
      'Skill, work, and opportunity are real — and they are gifts. Pride turns a paycheck into an idol.',
      'Invite: give in a way that says out loud, “This income has a Source, and it is not only me.”',
    ],
  },
  {
    book: '1 Chronicles', chapter: 29, verseStart: 9,
    comment: 'When Israel\'s offering for the temple was given "with perfect heart," the people\'s response was joy, not relief that it was over; willing giving and rejoicing arrive together.',
    talkPoints: [
      'When Israel gave for the temple with a whole heart, the next word in the story is joy — not exhaustion.',
      'Willing giving and rejoicing travel together. Grudging giving leaves the room heavier.',
      'Invite: let’s give in a way we can actually rejoice over when we walk out these doors.',
    ],
  },
  {
    book: '1 Chronicles', chapter: 29, verseStart: 14,
    comment: 'David\'s prayer after that offering: even a king\'s wealth is only God\'s own returned to Him — "for all things come of Thee, and of Thine own have we given Thee."',
    talkPoints: [
      'A king looks at a mountain of gifts and still prays, “All of this came from You. We only gave You Your own.”',
      'If David could not take credit, neither can we. Offertory is returning, not donating.',
      'Invite: as you give, you can pray David’s line: “Of Thine own have we given Thee.”',
    ],
  },
  {
    book: 'Psalms', chapter: 96, verseStart: 8,
    comment: 'Continues the summons of the verse before it: giving God "the glory due unto His name" is completed by physically bringing an offering into His courts — an act, not only an attitude.',
    talkPoints: [
      'Glory due His name is not only a feeling. This verse says: bring an offering, and come into His courts.',
      'Worship has a body. It stands, it sings, and it also brings something.',
      'Invite: complete the worship of this hour by physically bringing your gift into His house.',
    ],
  },
  {
    book: 'Proverbs', chapter: 11, verseStart: 24, verseEnd: 25,
    comment: 'A paradox at the center of biblical giving: withholding "more than is meet" tends to poverty, while the liberal soul — the one who waters others — ends up watered themselves.',
    talkPoints: [
      'Scripture is not shy about the paradox: scatter and increase; hoard and get poorer.',
      'The liberal soul is watered. People who refresh others do not end up empty — God sees to that.',
      'Invite: water someone else’s need through this offering, and trust God to water you.',
    ],
  },
  {
    book: 'Matthew', chapter: 25, verseStart: 21,
    comment: 'The commendation in the parable of the talents goes to faithfulness with "a few things," not the size of the return — the same measure by which every offering, however small, is received.',
    talkPoints: [
      'The master does not say, “You made the most money.” He says, “You were faithful with a few things.”',
      'God is looking for faithfulness in what He already entrusted — salary, time, influence — not a spectacular total.',
      'Invite: be a “few things” faithful giver today. That is the servant who hears “well done.”',
    ],
  },
  {
    book: 'Mark', chapter: 12, verseStart: 41, verseEnd: 44,
    comment: 'Mark\'s account of the widow\'s two mites: Jesus calls His disciples over specifically to watch her give, making sure the lesson — sacrifice measured by what\'s kept back, not what\'s dropped in — isn\'t missed.',
    talkPoints: [
      'Jesus sat down opposite the treasury on purpose. He wanted the disciples to watch how people give.',
      'He did not praise the size of the drop. He praised that she kept nothing back for herself.',
      'Invite: give in a way Jesus could point to — not for show, but because trust cost you something real.',
    ],
  },
  {
    book: 'Luke', chapter: 6, verseStart: 38,
    comment: 'Jesus ties giving to a returning measure, "pressed down, and shaken together, and running over" — not as a formula to profit by, but as the shape of how grace actually moves.',
    talkPoints: [
      'Jesus describes giving with kitchen language: pressed down, shaken together, running over.',
      'This is not a scheme to get rich. It is the shape of grace — it moves outward, then comes back fuller.',
      'Invite: give a running-over kind of gift, and leave the return in God’s hands.',
    ],
  },
  {
    book: '1 Corinthians', chapter: 4, verseStart: 2,
    comment: 'The one qualification asked of a steward isn\'t wealth or skill but faithfulness — the standard giving is measured against, whatever the size of what has been entrusted.',
    talkPoints: [
      'A steward’s job description is short: be found faithful. Not famous. Not wealthy. Faithful.',
      'Your offering is one of the places faithfulness shows — quietly, every week, when nobody is counting you.',
      'Invite: be a faithful steward this morning with whatever has been put in your trust.',
    ],
  },
  {
    book: '2 Corinthians', chapter: 8, verseStart: 9,
    comment: 'Paul grounds the appeal for the Corinthians\' offering in the gospel itself: Christ "became poor" so His poverty could make others rich — the pattern every offering imitates in miniature.',
    talkPoints: [
      'Paul does not start the offering appeal with a budget. He starts with Jesus, who became poor for us.',
      'If the Son of God stepped down so we could be made rich toward God, our giving is a small copy of that step.',
      'Invite: let this gift look like His — costly, willing, and aimed at making someone else spiritually rich.',
    ],
  },
  {
    book: 'Philippians', chapter: 4, verseStart: 18,
    comment: 'Paul describes the Philippians\' gift to him in the language of temple sacrifice, "an odour of a sweet smell" — giving to support gospel work is itself a form of worship God receives as such.',
    talkPoints: [
      'The Philippians sent money to a missionary, and Paul called it a sacrifice God could smell — worship language.',
      'Supporting gospel work is not “just practical.” Heaven receives it as an offering on the altar.',
      'Invite: this gift toward God’s work is worship. Treat it that way as it leaves your hand.',
    ],
  },
  {
    book: 'Hebrews', chapter: 13, verseStart: 16,
    comment: 'Alongside praise, "to do good and to communicate" (share what we have) is named a sacrifice God is "well pleased" with; offerings didn\'t end with the cross, they simply changed form.',
    talkPoints: [
      'Hebrews says praise is a sacrifice — and so is doing good and sharing what you have.',
      'The cross did not cancel offerings. It changed them from animals on an altar to lives that share.',
      'Invite: please God this morning with a sacrifice of sharing. That is a gift He is well pleased with.',
    ],
  },
];

export function formatOffertoryRef(ref: OffertoryReference): string {
  return ref.verseEnd ? `${ref.book} ${ref.chapter}:${ref.verseStart}-${ref.verseEnd}` : `${ref.book} ${ref.chapter}:${ref.verseStart}`;
}

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const diff = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start;
  return Math.floor(diff / 86_400_000);
}

export function getOffertoryReferenceOfDay(date: Date = new Date()): OffertoryReference {
  return OFFERTORY_REFERENCES[dayOfYear(date) % OFFERTORY_REFERENCES.length];
}
