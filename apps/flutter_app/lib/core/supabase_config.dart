/// CricketMitra runtime configuration.
///
/// No project URL, publishable/anon key or administrator email is hardcoded in
/// source control. Pass the public Supabase URL and publishable key at build
/// time, for example:
///
///   flutter build apk --dart-define=SUPABASE_URL=... \
///     --dart-define=SUPABASE_ANON_KEY=...
///
/// The app refuses privileged operations when these values are missing.
class SupabaseConfig {
  static const String url = String.fromEnvironment('SUPABASE_URL');

  static const String anonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  static const String webBaseUrl = String.fromEnvironment(
    'CRICKETMITRA_WEB_URL',
    defaultValue: 'https://cricketmitra.vercel.app',
  );

  static const String supportEmail = String.fromEnvironment(
    'CRICKETMITRA_SUPPORT_EMAIL',
    defaultValue: 'cricketmitraofficial@gmail.com',
  );

  static bool get isConfigured => url.isNotEmpty && anonKey.isNotEmpty;
}

/// Preset ground rules shown in tournament hosting forms. These are UI presets
/// only; the actual rules text is saved with the tournament.
class GroundRulePreset {
  final String id;
  final String en;
  final String hi;
  final bool defaultOn;

  const GroundRulePreset({
    required this.id,
    required this.en,
    required this.hi,
    required this.defaultOn,
  });
}

const List<GroundRulePreset> kPresetGroundRules = [
  GroundRulePreset(
    id: 'no_lbw',
    en: 'No LBW rule applicable for tennis/tape-ball matches.',
    hi: 'टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'free_hit',
    en: 'Free hit applies on all front-foot and height no-balls.',
    hi: 'सभी फ्रंट-फुट व हाइट नो-बॉल पर अगली गेंद फ्री हिट रहेगी।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'max_bowler_ov',
    en: 'Maximum overs per bowler applies according to match length.',
    hi: 'प्रति गेंदबाज अधिकतम ओवर सीमा मैच के अनुसार लागू होगी।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'umpire_final',
    en: 'Field umpire decision is final and binding on all participating squads.',
    hi: 'मैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'report_30m',
    en: 'Both teams must report 30 minutes before official match time.',
    hi: 'दोनों टीमों को निर्धारित समय से 30 मिनट पूर्व मैदान पर उपस्थित होना अनिवार्य है।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'super_over',
    en: 'Tied matches will be decided via a 1-over Super Over.',
    hi: 'मैच टाई होने पर 1 ओवर का सुपर ओवर खेला जाएगा।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'walkover_forfeit',
    en: 'Any team abandoning a match midway or disputing official decisions forfeits the match (Walkover) and entry fee.',
    hi: 'मैच बीच में छोड़ने या विवाद करने वाली टीम को वॉकओवर (हार) माना जाएगा और एंट्री फीस जब्त होगी।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'single_team_player',
    en: 'A player cannot represent more than one team in this tournament.',
    hi: 'एक खिलाड़ी इस टूर्नामेंट में एक से अधिक टीमों से नहीं खेल सकता।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'id_proof',
    en: 'Players must carry valid photo ID proof for ground verification if requested.',
    hi: 'आवश्यकता पड़ने पर खिलाड़ियों को ग्राउंड पर वैध फोटो पहचान पत्र दिखाना होगा।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'toss_15m',
    en: 'Coin toss will be conducted 15 minutes prior to start; late teams may face overs deduction.',
    hi: 'मैच शुरू होने से 15 मिनट पहले टॉस होगा; देरी करने वाली टीम के ओवर काटे जा सकते हैं।',
    defaultOn: true,
  ),
  GroundRulePreset(
    id: 'last_man',
    en: 'Last-man batting is allowed if only one batter remains.',
    hi: 'अंतिम एक बल्लेबाज शेष रहने पर भी बल्लेबाजी जारी रखने की अनुमति होगी।',
    defaultOn: false,
  ),
  GroundRulePreset(
    id: 'night_dew',
    en: 'Wet ball towel wiping or replacement is permitted after 5 overs in night/dew matches.',
    hi: 'रात्रि/ओस वाले मैचों में 5 ओवर के बाद गीली गेंद पोंछने या बदलने की अनुमति होगी।',
    defaultOn: false,
  ),
  GroundRulePreset(
    id: 'box_boundary',
    en: 'Local ground wall/tree boundary rules apply as briefed before toss.',
    hi: 'टॉस से पहले बताए गए स्थानीय ग्राउंड/दीवार बाउंड्री नियम लागू होंगे।',
    defaultOn: false,
  ),
  GroundRulePreset(
    id: 'mankad',
    en: 'Non-striker run-out (backing up too far) is legal as per ICC laws.',
    hi: 'गेंद फेंकने से पहले क्रीज से बाहर निकलने पर नॉन-स्ट्राइकर रन-आउट मान्य होगा।',
    defaultOn: false,
  ),
];
