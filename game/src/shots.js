// The screenshot scenes behind ?shot=start|howto|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot that forges words out of the letters on the board, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import { STEP, LETTER_FREQ } from './config.js';
import { WORDS_PACKED } from './words.js';
import { SCREEN_HOWTO, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export const SHOT_NAMES = ['start', 'howto', 'play', 'end'];

/**
 * The dictionary, grouped by first letter (built once, lazily): the autopilot looks
 * for a word starting with the chain letter among the letters on the board, so it
 * never stalls the way a fixed candidate list would.
 */
let wordsByFirst = null;
function byFirst() {
  if (wordsByFirst) return wordsByFirst;
  wordsByFirst = new Map();
  for (const word of WORDS_PACKED.split(' ')) {
    if (word.length < 3 || word.length > 7) continue;
    const first = word[0];
    if (!wordsByFirst.has(first)) wordsByFirst.set(first, []);
    wordsByFirst.get(first).push(word);
  }
  return wordsByFirst;
}

const START_SECONDS = 5;
const PLAY_SECONDS = 60;
const PLAY_TARGET_SCORE = 150;
const END_LIMIT_SECONDS = 600;
/** The end scene's pilot takes only this share of its forging chances, so tiles pile up. */
const END_FORGE_EVERY = 10;
const END_FORGE_TAKEN = 3;

/** A tile's letter, whatever field the world stores it under. */
function tileLetter(tile) {
  return String(tile.ch ?? tile.letter ?? tile.char ?? '').toLowerCase();
}

/** How many selected tiles the state holds, whether selection is a list or a count. */
function selectedCount(state) {
  if (Array.isArray(state.selected)) return state.selected.length;
  if (typeof state.selected === 'number') return state.selected;
  const spell = state.spell;
  if (typeof spell === 'string') return spell.length;
  if (Array.isArray(spell)) return spell.length;
  return 0;
}

/** Counts of the unselected letters currently on the board. */
function lettersOnBoard(state) {
  const counts = new Map();
  for (const tile of state.tiles ?? []) {
    if (tile.selected) continue;
    const ch = tileLetter(tile);
    if (!ch) continue;
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return counts;
}

/** Whether `word` can be spelled from the counted letters. */
function canSpell(word, counts) {
  const need = new Map();
  for (const ch of word) need.set(ch, (need.get(ch) ?? 0) + 1);
  for (const [ch, n] of need) {
    if ((counts.get(ch) ?? 0) < n) return false;
  }
  return true;
}

/** The letter a chained word must start with: the last letter of the previous word, or none. */
function requiredStart(state) {
  const last = state.lastWord;
  if (typeof last === 'string' && last.length > 0) return last[last.length - 1];
  return '';
}

/**
 * Everyday words the autopilot tries first, so the forged-words log reads like a
 * person playing; the dictionary scan below is the fallback when none of these fit.
 * Every word here is 3-7 letters and in the game's dictionary (verified by a script).
 */
const COMMON = [
  'apple', 'ant', 'arm', 'art', 'ask', 'ape', 'air', 'act', 'age', 'ago',
  'able', 'about', 'after', 'again', 'animal', 'answer', 'april', 'area', 'around', 'ball',
  'bird', 'bear', 'book', 'bread', 'blue', 'brave', 'boat', 'baby', 'back', 'bake',
  'band', 'bank', 'barn', 'base', 'bath', 'bean', 'beat', 'bed', 'bee', 'bell',
  'belt', 'bend', 'best', 'bike', 'bill', 'bite', 'blow', 'boil', 'bone', 'boot',
  'born', 'boss', 'both', 'bowl', 'boy', 'brain', 'brick', 'bridge', 'bright', 'bring',
  'broad', 'broke', 'brown', 'brush', 'build', 'cat', 'dog', 'sun', 'rain', 'star',
  'tree', 'fish', 'play', 'word', 'game', 'fire', 'rock', 'moon', 'king', 'jump',
  'fast', 'slow', 'green', 'red', 'gold', 'love', 'hope', 'time', 'life', 'hand',
  'foot', 'head', 'tail', 'wind', 'snow', 'nest', 'tiger', 'cake', 'milk', 'egg',
  'frog', 'duck', 'ship', 'train', 'house', 'stone', 'sand', 'sea', 'sky', 'night',
  'day', 'light', 'dark', 'happy', 'quick', 'smart', 'magic', 'music', 'dance', 'sing',
  'run', 'eat', 'sit', 'top', 'hat', 'cup', 'pen', 'box', 'key', 'door',
  'garden', 'flower', 'river', 'ocean', 'forest', 'island', 'winter', 'summer', 'spring', 'autumn',
  'storm', 'cloud', 'thunder', 'friend', 'family', 'mother', 'father', 'sister', 'brother', 'school',
  'table', 'chair', 'window', 'kitchen', 'oven', 'plate', 'spoon', 'call', 'came', 'camp',
  'can', 'cap', 'car', 'card', 'care', 'carry', 'case', 'cash', 'cast', 'catch',
  'cause', 'cell', 'center', 'chance', 'change', 'charge', 'check', 'cheese', 'chicken', 'child',
  'chip', 'choice', 'choose', 'church', 'circle', 'city', 'class', 'clean', 'clear', 'climb',
  'clock', 'close', 'cloth', 'club', 'coach', 'coast', 'coat', 'code', 'coffee', 'coin',
  'cold', 'collect', 'college', 'color', 'come', 'comfort', 'common', 'company', 'compare', 'cook',
  'cool', 'copy', 'corn', 'corner', 'correct', 'cost', 'cotton', 'couch', 'could', 'count',
  'country', 'course', 'court', 'cover', 'crack', 'craft', 'crash', 'cream', 'create', 'credit',
  'crew', 'cried', 'cross', 'crowd', 'crown', 'cry', 'cure', 'curious', 'current', 'curtain',
  'curve', 'cut', 'cycle', 'dad', 'danger', 'date', 'dawn', 'dead', 'deal', 'dear',
  'death', 'debate', 'decide', 'deep', 'deer', 'defend', 'degree', 'delay', 'deliver', 'demand',
  'demo', 'dentist', 'deny', 'depend', 'desert', 'design', 'desk', 'detail', 'detect', 'develop',
  'device', 'devil', 'diamond', 'diary', 'dice', 'die', 'diet', 'differ', 'dig', 'digital',
  'dim', 'dinner', 'direct', 'dirt', 'dirty', 'disco', 'dish', 'disk', 'display', 'dive',
  'divide', 'doctor', 'doll', 'dot', 'double', 'doubt', 'down', 'dozen', 'draft', 'drag',
  'dragon', 'draw', 'dream', 'dress', 'drink', 'drive', 'drop', 'drum', 'dry', 'due',
  'dull', 'during', 'dust', 'duty', 'each', 'eager', 'eagle', 'ear', 'early', 'earn',
  'earth', 'ease', 'east', 'easy', 'echo', 'edge', 'edit', 'eight', 'either', 'elbow',
  'elder', 'elect', 'elegant', 'element', 'eleven', 'else', 'email', 'empty', 'end', 'enemy',
  'energy', 'engine', 'enjoy', 'enough', 'enter', 'entry', 'equal', 'escape', 'even', 'evening',
  'event', 'every', 'exact', 'exam', 'example', 'except', 'excited', 'excuse', 'exist', 'exit',
  'expect', 'explain', 'explore', 'express', 'extra', 'eye', 'face', 'fact', 'fail', 'fair',
  'faith', 'fall', 'false', 'famous', 'fan', 'fancy', 'far', 'farm', 'fat', 'fault',
  'fear', 'feather', 'feature', 'feed', 'feel', 'feet', 'fell', 'fellow', 'felt', 'fence',
  'fetch', 'fever', 'few', 'field', 'fierce', 'fight', 'figure', 'fill', 'film', 'final',
  'find', 'fine', 'finger', 'finish', 'firm', 'first', 'fit', 'five', 'fix', 'flag',
  'flame', 'flash', 'flat', 'flavor', 'flee', 'fleet', 'flesh', 'flight', 'float', 'flood',
  'floor', 'flour', 'flow', 'fly', 'focus', 'fog', 'fold', 'folk', 'follow', 'food',
  'fool', 'for', 'force', 'forget', 'fork', 'form', 'fortune', 'forward', 'found', 'four',
  'fox', 'frame', 'free', 'freeze', 'fresh', 'from', 'front', 'frost', 'fruit', 'fuel',
  'full', 'fun', 'funny', 'future', 'gain', 'gap', 'gas', 'gate', 'gather', 'gave',
  'gear', 'gem', 'general', 'gentle', 'get', 'gift', 'girl', 'give', 'glad', 'glass',
  'gleam', 'glide', 'global', 'glory', 'glove', 'glow', 'goal', 'goat', 'god', 'golf',
  'gone', 'good', 'goose', 'got', 'govern', 'grab', 'grade', 'grain', 'grand', 'grape',
  'grass', 'gray', 'great', 'greet', 'grey', 'grid', 'grief', 'grin', 'grip', 'grocery',
  'ground', 'group', 'grow', 'guard', 'guess', 'guest', 'guide', 'guilty', 'guitar', 'gun',
  'guy', 'habit', 'hair', 'half', 'hall', 'handle', 'hang', 'happen', 'hard', 'harm',
  'harvest', 'hate', 'have', 'hawk', 'hay', 'heal', 'health', 'hear', 'heart', 'heat',
  'heavy', 'hedge', 'heel', 'height', 'held', 'hello', 'help', 'hen', 'herb', 'here',
  'hero', 'hidden', 'hide', 'high', 'hill', 'hint', 'hip', 'hire', 'history', 'hit',
  'hobby', 'hold', 'hole', 'holiday', 'hollow', 'holy', 'home', 'honest', 'honey', 'honor',
  'hook', 'horn', 'horse', 'host', 'hotel', 'hour', 'how', 'huge', 'human', 'humor',
  'hunt', 'hurry', 'hurt', 'hut', 'ice', 'icon', 'idea', 'ideal', 'ignore', 'ill',
  'image', 'imagine', 'impact', 'import', 'inch', 'income', 'indeed', 'index', 'indoor', 'infant',
  'inform', 'ink', 'inner', 'input', 'insect', 'inside', 'insist', 'inspire', 'install', 'instead',
  'insult', 'intend', 'intent', 'into', 'invite', 'involve', 'iron', 'issue', 'item', 'its',
  'itself', 'jacket', 'jam', 'jar', 'jaw', 'jazz', 'jeans', 'jet', 'jewel', 'job',
  'join', 'joint', 'joke', 'joy', 'judge', 'juice', 'june', 'jungle', 'junior', 'just',
  'keen', 'keep', 'kick', 'kid', 'kill', 'kind', 'kiss', 'kite', 'knee', 'knife',
  'knight', 'knock', 'know', 'lab', 'label', 'labor', 'ladder', 'lady', 'lake', 'lamp',
  'land', 'lane', 'lap', 'large', 'laser', 'last', 'late', 'laugh', 'launch', 'law',
  'lawn', 'layer', 'lazy', 'lead', 'leaf', 'league', 'lean', 'learn', 'leather', 'leave',
  'lecture', 'left', 'leg', 'legal', 'lemon', 'lend', 'length', 'lens', 'lesson', 'let',
  'letter', 'level', 'library', 'license', 'lie', 'lift', 'like', 'likely', 'limb', 'limit',
  'line', 'link', 'lion', 'lip', 'liquid', 'list', 'listen', 'little', 'live', 'load',
  'loan', 'local', 'lock', 'log', 'lonely', 'long', 'look', 'loose', 'lord', 'lose',
  'loss', 'lost', 'lot', 'loud', 'low', 'loyal', 'luck', 'luggage', 'lunch', 'lung',
  'machine', 'mad', 'mail', 'main', 'major', 'make', 'male', 'mall', 'mama', 'man',
  'manage', 'manner', 'many', 'map', 'march', 'mark', 'market', 'marry', 'mask', 'mass',
  'master', 'match', 'mate', 'math', 'matter', 'may', 'maybe', 'mayor', 'meal', 'mean',
  'meat', 'media', 'medical', 'meet', 'member', 'memory', 'mental', 'mention', 'menu', 'mere',
  'merit', 'mess', 'metal', 'method', 'middle', 'might', 'mild', 'mile', 'mill', 'mind',
  'mine', 'minor', 'mint', 'minus', 'minute', 'mirror', 'miss', 'mistake', 'mix', 'mobile',
  'model', 'modern', 'mom', 'moment', 'money', 'monkey', 'month', 'mood', 'moral', 'more',
  'morning', 'most', 'motion', 'motor', 'mount', 'mouse', 'mouth', 'move', 'movie', 'much',
  'mud', 'must', 'mutual', 'nail', 'name', 'nap', 'narrow', 'nation', 'native', 'natural',
  'nature', 'near', 'neat', 'neck', 'need', 'needle', 'neither', 'nerve', 'net', 'network',
  'neutral', 'never', 'new', 'news', 'next', 'nice', 'nine', 'noble', 'nod', 'noise',
  'none', 'noon', 'nor', 'normal', 'north', 'nose', 'note', 'notice', 'novel', 'now',
  'nuclear', 'number', 'nurse', 'nut', 'oak', 'oasis', 'oath', 'obey', 'object', 'october',
  'odd', 'off', 'offer', 'office', 'officer', 'often', 'oil', 'old', 'olympic', 'once',
  'one', 'onion', 'only', 'open', 'opera', 'opinion', 'oppose', 'option', 'orange', 'orbit',
  'order', 'organ', 'origin', 'other', 'ought', 'our', 'out', 'outer', 'output', 'over',
  'owe', 'own', 'owner', 'pace', 'pack', 'page', 'pain', 'paint', 'pair', 'palace',
  'pale', 'palm', 'pan', 'panel', 'panic', 'paper', 'parade', 'parent', 'park', 'part',
  'party', 'pass', 'past', 'path', 'patient', 'pattern', 'pause', 'pay', 'peace', 'peach',
  'peak', 'peanut', 'pear', 'pencil', 'people', 'pepper', 'perfect', 'perform', 'perhaps', 'period',
  'permit', 'person', 'pet', 'phase', 'phone', 'photo', 'phrase', 'piano', 'pick', 'picture',
  'piece', 'pig', 'pilot', 'pin', 'pink', 'pioneer', 'pipe', 'pitch', 'pizza', 'place',
  'plain', 'plan', 'plane', 'planet', 'plant', 'plastic', 'player', 'please', 'plenty', 'plot',
  'plus', 'pocket', 'poem', 'poet', 'point', 'polar', 'police', 'policy', 'polite', 'pond',
  'pool', 'poor', 'pop', 'popular', 'port', 'pose', 'post', 'pot', 'potato', 'pound',
  'pour', 'powder', 'power', 'praise', 'pray', 'precise', 'prefer', 'prepare', 'present', 'press',
  'pretty', 'prevent', 'price', 'pride', 'priest', 'primary', 'prime', 'prince', 'print', 'prior',
  'prison', 'private', 'prize', 'problem', 'proceed', 'process', 'produce', 'product', 'profile', 'profit',
  'program', 'project', 'promise', 'proof', 'proper', 'propose', 'protect', 'proud', 'prove', 'public',
  'pull', 'pulse', 'pump', 'punch', 'punish', 'pupil', 'pure', 'purple', 'purpose', 'push',
  'put', 'puzzle', 'queen', 'quiet', 'quit', 'quite', 'quiz', 'quote', 'rabbit', 'race',
  'radio', 'rail', 'raise', 'rally', 'range', 'rank', 'rapid', 'rare', 'rate', 'rather',
  'raw', 'ray', 'reach', 'react', 'read', 'ready', 'real', 'realize', 'really', 'reason',
  'rebel', 'recall', 'recent', 'recipe', 'record', 'recover', 'reduce', 'refer', 'reflect', 'reform',
  'refuse', 'regard', 'region', 'regret', 'regular', 'reject', 'relate', 'relax', 'release', 'relief',
  'rely', 'remain', 'remark', 'remind', 'remote', 'remove', 'rent', 'repair', 'repeat', 'replace',
  'reply', 'report', 'require', 'rescue', 'reserve', 'resist', 'resolve', 'resort', 'respect', 'respond',
  'rest', 'result', 'return', 'reveal', 'review', 'reward', 'rice', 'rich', 'ride', 'right',
  'ring', 'rise', 'risk', 'road', 'roar', 'roast', 'rocket', 'role', 'roll', 'roof',
  'room', 'root', 'rope', 'rose', 'rough', 'round', 'route', 'row', 'royal', 'rub',
  'rude', 'rug', 'rule', 'rural', 'rush', 'sad', 'safe', 'sail', 'salad', 'sale',
  'salt', 'same', 'sample', 'satisfy', 'sauce', 'save', 'say', 'scale', 'scan', 'scarce',
  'scare', 'scene', 'scheme', 'science', 'score', 'scout', 'scrap', 'scream', 'screen', 'script',
  'search', 'season', 'seat', 'second', 'secret', 'section', 'secure', 'see', 'seed', 'seek',
  'seem', 'select', 'self', 'sell', 'send', 'senior', 'sense', 'sent', 'series', 'serious',
  'serve', 'session', 'set', 'settle', 'seven', 'several', 'severe', 'shade', 'shadow', 'shake',
  'shall', 'shame', 'shape', 'share', 'sharp', 'she', 'sheep', 'sheet', 'shelf', 'shell',
  'shield', 'shift', 'shine', 'shirt', 'shock', 'shoe', 'shoot', 'shop', 'shore', 'short',
  'should', 'shout', 'show', 'shower', 'shut', 'sick', 'side', 'sight', 'sign', 'signal',
  'silent', 'silk', 'silly', 'silver', 'similar', 'simple', 'since', 'single', 'sink', 'sir',
  'site', 'six', 'size', 'skate', 'skill', 'skin', 'skirt', 'sleep', 'slice', 'slide',
  'slight', 'slim', 'slip', 'slope', 'small', 'smell', 'smile', 'smoke', 'smooth', 'snack',
  'snake', 'soap', 'soccer', 'social', 'society', 'sock', 'soft', 'soil', 'solar', 'soldier',
  'solid', 'solve', 'some', 'son', 'song', 'soon', 'sorry', 'sort', 'soul', 'sound',
  'soup', 'source', 'south', 'space', 'spare', 'speak', 'special', 'speech', 'speed', 'spell',
  'spend', 'sphere', 'spill', 'spin', 'spirit', 'split', 'spoke', 'sport', 'spot', 'spray',
  'spread', 'square', 'stable', 'staff', 'stage', 'stair', 'stand', 'start', 'state', 'station',
  'stay', 'steady', 'steak', 'steal', 'steam', 'steel', 'steep', 'stem', 'step', 'stick',
  'still', 'sting', 'stir', 'stock', 'stomach', 'stood', 'stop', 'store', 'story', 'stove',
  'strange', 'stream', 'street', 'stress', 'stretch', 'strict', 'strike', 'string', 'strip', 'stroke',
  'strong', 'student', 'studio', 'study', 'stuff', 'stupid', 'style', 'subject', 'submit', 'subway',
  'succeed', 'such', 'sudden', 'suffer', 'sugar', 'suggest', 'suit', 'super', 'supply', 'support',
  'sure', 'surface', 'survey', 'survive', 'suspect', 'swallow', 'swear', 'sweat', 'sweep', 'sweet',
  'swim', 'swing', 'switch', 'symbol', 'system', 'tackle', 'take', 'tale', 'talent', 'talk',
  'tall', 'tank', 'tape', 'target', 'task', 'taste', 'tax', 'tea', 'teach', 'team',
  'tear', 'teeth', 'tell', 'temper', 'temple', 'tend', 'tennis', 'tent', 'term', 'test',
  'text', 'than', 'thank', 'that', 'the', 'their', 'them', 'theme', 'then', 'theory',
  'there', 'these', 'they', 'thick', 'thin', 'thing', 'think', 'third', 'this', 'those',
  'though', 'thought', 'threat', 'three', 'throat', 'through', 'throw', 'thumb', 'thus', 'ticket',
  'tide', 'tie', 'tight', 'till', 'tin', 'tiny', 'tip', 'tire', 'tissue', 'title',
  'toast', 'today', 'toe', 'toilet', 'token', 'told', 'tomato', 'tone', 'tongue', 'tonight',
  'too', 'took', 'tool', 'tooth', 'topic', 'total', 'touch', 'tough', 'tour', 'toward',
  'towel', 'tower', 'town', 'toy', 'trace', 'track', 'trade', 'traffic', 'travel', 'tray',
  'treat', 'trend', 'trial', 'tribe', 'trick', 'trip', 'troop', 'trouble', 'truck', 'true',
  'truly', 'trunk', 'trust', 'truth', 'try', 'tube', 'tune', 'tunnel', 'turn', 'twelve',
  'twenty', 'twice', 'twin', 'two', 'type', 'typical', 'ugly', 'uncle', 'under', 'unit',
  'until', 'upon', 'upper', 'upset', 'urban', 'urge', 'use', 'used', 'useful', 'usual',
  'valley', 'value', 'van', 'various', 'vast', 'vehicle', 'venture', 'verb', 'verify', 'version',
  'very', 'vessel', 'veteran', 'via', 'victim', 'victory', 'video', 'view', 'village', 'vine',
  'violin', 'virtual', 'virus', 'visible', 'vision', 'visit', 'visual', 'voice', 'volcano', 'volume',
  'vote', 'wait', 'wake', 'walk', 'wall', 'want', 'war', 'warm', 'warn', 'wash',
  'waste', 'watch', 'water', 'wave', 'way', 'weak', 'wealth', 'weapon', 'wear', 'weather',
  'web', 'wedding', 'week', 'weigh', 'weird', 'welcome', 'well', 'west', 'wet', 'whale',
  'what', 'wheel', 'when', 'where', 'which', 'while', 'whisper', 'white', 'who', 'whole',
  'why', 'wide', 'wife', 'wild', 'will', 'win', 'wine', 'wing', 'winner', 'wipe',
  'wire', 'wise', 'wish', 'with', 'within', 'without', 'witness', 'wolf', 'woman', 'wonder',
  'wood', 'wooden', 'wool', 'work', 'world', 'worry', 'worth', 'would', 'wound', 'wrap',
  'wrist', 'write', 'wrong', 'yard', 'year', 'yellow', 'yes', 'yet', 'yield', 'you',
  'young', 'your', 'youth', 'zero', 'zone', 'zoo',
];

/** Commonness of a word: the sum of its letters' spawn frequencies. The fallback
 * scan prefers everyday words (CAT) over dictionary rarities (YIRK). */
const FREQ = new Map();
for (const ch of LETTER_FREQ) FREQ.set(ch.toLowerCase(), (FREQ.get(ch.toLowerCase()) ?? 0) + 1);
function commonness(word) {
  let score = 0;
  for (const ch of word) score += FREQ.get(ch) ?? 0;
  return score;
}

/** The first word the board can spell under the chain rule, or null. Prefers a
 * 4+ letter word on the first pass, then takes any word that fits. */
function findWord(state) {
  const start = requiredStart(state);
  const counts = lettersOnBoard(state);
  for (const word of COMMON) {
    if (start && word[0] !== start) continue;
    if (canSpell(word, counts)) return word;
  }
  const lists = [];
  if (start) {
    const list = byFirst().get(start);
    if (list) lists.push(list);
  } else {
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
      const list = byFirst().get(letter);
      if (list) lists.push(list);
    }
  }
  for (const minLen of [4, 3]) {
    let best = null;
    let bestScore = -1;
    for (const list of lists) {
      for (const word of list) {
        if (word.length < minLen) continue;
        if (!canSpell(word, counts)) continue;
        // Everyday first, then longer, then alphabetical (lists are sorted).
        const score = commonness(word) * 10 + word.length;
        if (score > bestScore) {
          bestScore = score;
          best = word;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * Select a word's letters on the board, one at a time. A selection only counts when
 * the state's selection grows, so this works whatever selectLetter returns.
 */
function selectWord(world, word) {
  for (const ch of word) {
    const before = selectedCount(world.state);
    world.selectLetter(ch);
    if (selectedCount(world.state) <= before) return false;
  }
  return true;
}

/** Forge the first word the board allows; true when a word was forged. */
function tryForge(world) {
  if (selectedCount(world.state) > 0) world.clearSelection();
  const word = findWord(world.state);
  if (word === null) return false;
  if (!selectWord(world, word)) {
    world.clearSelection();
    return false;
  }
  const result = world.submitWord();
  if (result && result.ok) return true;
  world.clearSelection();
  return false;
}

/** Leave one word selected (but unforged) so the shot shows a live selection. */
function stageSelection(world) {
  if (selectedCount(world.state) > 0) world.clearSelection();
  const word = findWord(world.state);
  if (word !== null) selectWord(world, word);
}

/**
 * A deterministic yes/no for step `index`: true for `taken` out of every `every`
 * steps, spread by a fixed multiplier so the pattern does not bunch up.
 */
function chanceTaken(index, every, taken) {
  return ((index * 2654435761) >>> 0) % every < taken;
}

/**
 * Step `world` forward for up to `seconds`, forging when the pilot allows it.
 * Stops early when the run ends, when the score passes `targetScore` (0 to ignore),
 * or when a floor clears and cannot be advanced. Returns true when the run ended.
 */
function runAutopilot(world, seconds, forgeEvery, forgeTaken, targetScore) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    world.step(STEP);
    const state = world.state;
    if (state.over) return true;
    if (state.floorClear) {
      world.nextFloor();
      continue;
    }
    if (targetScore > 0 && state.score > targetScore) return false;
    if (selectedCount(state) === 0 && chanceTaken(index, forgeEvery, forgeTaken)) {
      tryForge(world);
    }
  }
  return Boolean(world.state.over);
}

/**
 * Set `world` to the named scene (start, howto, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.toTitle();
  if (name !== 'play' && name !== 'end') {
    world.startRun('tower');
    for (let index = 0; index < Math.round(START_SECONDS / STEP); index += 1) {
      world.step(STEP);
      if (world.state.over) break;
    }
    if (selectedCount(world.state) > 0) world.clearSelection();
    return { screen: name === 'howto' ? SCREEN_HOWTO : SCREEN_TITLE };
  }
  if (name === 'play') {
    world.startRun('tower');
    // Forge about once every 2 seconds: the board stays full, so the words the
    // pilot finds are everyday ones and the frame shows a busy board.
    runAutopilot(world, PLAY_SECONDS, 120, 1, PLAY_TARGET_SCORE);
    if (world.state.over) return { screen: SCREEN_OVER };
    stageSelection(world);
    return { screen: SCREEN_PLAY };
  }
  world.startRun('blitz');
  const over = runAutopilot(world, END_LIMIT_SECONDS, 15, 5, 0);
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY };
}
