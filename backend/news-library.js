// TEST NEWS LIBRARY: invented articles from the 8 parody outlets in frontend/lib/logic.js (SRC).
// The posts in the demo are invented, so the AI compares them with this library instead of real news.
// Nothing here was published by any real outlet. Each article: src (outlet index in SRC), h (hours ago),
// title, summary. Some stories are carried by every outlet, some by a few, some by none, and outlets
// sometimes disagree on a detail, as they do in real life. The AI is never told which post an article "belongs" to.

export const ARTICLES = [
  // --- Bank keeps the overnight policy rate (all outlets)
  { src: 0, h: 6, title: '国行维持隔夜政策利率不变', summary: '国家银行货币政策委员会今日议息后宣布，隔夜政策利率维持在3.00%。' },
  { src: 1, h: 6, title: 'Central bank keeps overnight policy rate unchanged', summary: 'The monetary policy committee held the OPR at 3.00% after its meeting, citing steady growth and moderate inflation.' },
  { src: 2, h: 6, title: 'OPR dikekalkan pada 3.00 peratus', summary: 'Jawatankuasa Dasar Monetari mengekalkan Kadar Dasar Semalaman (OPR) pada 3.00 peratus selepas mesyuarat hari ini.' },
  { src: 3, h: 5, title: 'OPR unchanged at 3% — what it means for your loans', summary: 'Home loan and fixed deposit rates are expected to stay the same after the central bank left the OPR at 3.00%.' },
  { src: 4, h: 5, title: 'OPR stays put at 3.00%', summary: 'Economists had expected the rate to be held, as inflation remains moderate.' },
  { src: 5, h: 4, title: 'OPR kekal, pinjaman rumah tidak berubah', summary: 'Ringkasan: OPR kekal pada 3.00 peratus.' },
  { src: 6, h: 6, title: '隔夜政策利率维持3%', summary: '国行宣布隔夜政策利率维持不变，房贷利率料保持现有水平。' },
  { src: 7, h: 5, title: 'Rate held at 3.00% as growth stays steady', summary: 'The overnight policy rate was left unchanged at the latest monetary policy meeting.' },

  // --- Factory fire in Shah Alam (outlets differ on the number injured; one outlet has nothing)
  { src: 0, h: 1, title: '莎阿南工业区工厂大火 初步消息12人受伤', summary: '今早莎阿南一工业区工厂发生大火，据初步消息，12人受伤，消拯局正在灌救。' },
  { src: 1, h: 1, title: 'Shah Alam factory fire: 2 injured, 10 treated for smoke', summary: 'Bomba said two workers were injured and ten others were treated at the scene for smoke inhalation.' },
  { src: 2, h: 1, title: 'Kebakaran kilang di Shah Alam, dua cedera', summary: 'Dua pekerja cedera dalam kebakaran sebuah kilang di kawasan perindustrian Shah Alam pagi ini, menurut Bomba.' },
  { src: 3, h: 1, title: 'Two hurt as fire breaks out at Shah Alam factory', summary: 'Firefighters brought the blaze under control within an hour. Two workers were taken to hospital.' },
  { src: 4, h: 1, title: '12 injured in Shah Alam factory fire, residents say', summary: 'Residents near the industrial park said twelve people were hurt; the fire department has not confirmed the figure.' },
  { src: 6, h: 1, title: '莎阿南工厂失火 12人受伤', summary: '莎阿南工业区工厂今早起火，12人受伤，附近居民被劝避开该区。' },
  { src: 7, h: 1, title: 'Factory blaze in Shah Alam, 2 hurt', summary: 'Two people were hurt in a fire at a factory in Shah Alam this morning.' },

  // --- Hari Raya toll-free days (most outlets)
  { src: 0, h: 20, title: '开斋节免过路费3天', summary: '政府宣布开斋节期间大道免收过路费3天，从开斋节第一天开始。' },
  { src: 1, h: 20, title: 'Free tolls on 3 days of the festive season', summary: 'Highway users will not pay tolls for three days starting on the first day of Hari Raya.' },
  { src: 3, h: 19, title: 'Toll-free for 3 days over Hari Raya', summary: 'The works ministry confirmed the toll exemption for the first three days of Hari Raya.' },
  { src: 4, h: 18, title: '3-day toll exemption for Hari Raya', summary: 'The exemption applies to all highways from the first day of Hari Raya.' },
  { src: 5, h: 20, title: 'Tol percuma 3 hari sempena Hari Raya', summary: 'Pengguna lebuh raya tidak perlu membayar tol selama tiga hari bermula hari raya pertama.' },
  { src: 6, h: 19, title: '开斋节大道免费3天', summary: '开斋节首日起，全国大道免收过路费3天。' },

  // --- Heavy rain warning on the east coast (all outlets)
  { src: 0, h: 1, title: '橙色警报：吉兰丹、登嘉楼、彭亨豪雨至周日', summary: '气象局发出橙色警报，三州持续豪雨至周日，民众应做好防灾准备。' },
  { src: 1, h: 1, title: 'Orange alert for heavy rain in three east coast states until Sunday', summary: 'The weather department warned of continuous heavy rain in Kelantan, Terengganu and Pahang.' },
  { src: 2, h: 1, title: 'Amaran hujan lebat berterusan: Kelantan, Terengganu, Pahang', summary: 'Amaran tahap jingga dikeluarkan sehingga Ahad.' },
  { src: 3, h: 1, title: 'East coast on orange alert as monsoon rain continues', summary: 'Residents in Kelantan, Terengganu and Pahang are advised to prepare for floods.' },
  { src: 4, h: 1, title: 'Heavy rain alert for Kelantan, Terengganu and Pahang', summary: 'The alert is in force until Sunday.' },
  { src: 5, h: 1, title: 'Amaran jingga hujan lebat di tiga negeri', summary: 'Hujan lebat berterusan dijangka di Kelantan, Terengganu dan Pahang hingga Ahad.' },
  { src: 6, h: 1, title: '东海岸三州发布豪雨橙色警报', summary: '吉兰丹、登嘉楼和彭亨持续豪雨至周日。' },
  { src: 7, h: 1, title: 'Monsoon: orange alert until Sunday', summary: 'Continuous heavy rain is expected in three east coast states.' },

  // --- Haze: online classes on Tuesday (outlets disagree on which districts)
  { src: 0, h: 3, title: '烟霾：巴生、八打灵、鹅唛学校周二上网课', summary: '州教育局宣布，受烟霾影响，三县学校周二改为线上教学。' },
  { src: 1, h: 3, title: 'Only Klang district schools switch to online classes', summary: 'The state education department said only schools in Klang district will hold online classes on Tuesday because of haze.' },
  { src: 2, h: 3, title: 'Klang district only, says state education department', summary: 'Sekolah di daerah Klang sahaja akan beralih ke kelas dalam talian pada hari Selasa.' },
  { src: 3, h: 2, title: 'Three districts move to online classes on Tuesday', summary: 'Schools in Petaling, Klang and Gombak will teach online on Tuesday due to haze.' },
  { src: 4, h: 3, title: 'Online classes for Klang schools on Tuesday', summary: 'Schools in the Klang district will switch to online learning on Tuesday.' },
  { src: 5, h: 3, title: 'PdPR di daerah Klang sahaja', summary: 'Pembelajaran dalam talian hari Selasa melibatkan sekolah di daerah Klang sahaja.' },
  { src: 6, h: 2, title: '巴生、八打灵、鹅唛三县学校周二网课', summary: '因烟霾，三县学校周二改为网课。' },
  { src: 7, h: 3, title: 'Klang district schools go online', summary: 'Klang district schools will hold online classes on Tuesday because of haze.' },

  // --- Crocodile in a Kuching drain (small local story: a few outlets)
  { src: 0, h: 14, title: '古晋住宅区沟渠惊现鳄鱼 消拯局到场', summary: '昨晚古晋一住宅区的沟渠出现鳄鱼，消拯局已接获通报。' },
  { src: 4, h: 13, title: 'Crocodile spotted in Kuching drain, Bomba alerted', summary: 'Residents of a Kuching housing estate reported a crocodile in a monsoon drain last night.' },
  { src: 5, h: 14, title: 'Buaya dalam longkang taman perumahan di Kuching', summary: 'Seekor buaya dilihat dalam longkang di sebuah taman perumahan di Kuching malam tadi.' },
  { src: 6, h: 12, title: '古晋花园沟渠现鳄踪', summary: '古晋一花园沟渠昨晚出现鳄鱼，居民被提醒看好小孩和宠物。' },

  // --- SS2 night market (only talk, no confirmed day)
  { src: 0, h: 30, title: 'SS2夜市或改日营业 尚未落实', summary: '有小贩透露SS2夜市或改到星期四，但市政厅尚未发出通告。' },
  { src: 6, h: 28, title: 'SS2 traders discussing a new day for the night market', summary: 'Some traders want to move the SS2 night market to another day. No date has been decided.' },

  // --- Scheduled water cut (all outlets)
  { src: 0, h: 2, title: '周六停水 上午9时至晚上11时', summary: '八打灵及巴生部分地区周六有计划停水。' },
  { src: 1, h: 2, title: 'Saturday water cut, 9am to 11pm', summary: 'Parts of Petaling and Klang will have a scheduled water supply disruption on Saturday.' },
  { src: 2, h: 2, title: 'Gangguan bekalan air berjadual pada hari Sabtu', summary: 'Sebahagian Petaling dan Klang terjejas dari 9 pagi hingga 11 malam.' },
  { src: 3, h: 2, title: 'Water cut this Saturday in Petaling and Klang', summary: 'Supply will be disrupted from 9am to 11pm for pipe works.' },
  { src: 4, h: 2, title: 'Scheduled water disruption on Saturday', summary: 'Parts of Petaling and Klang affected, 9am to 11pm.' },
  { src: 5, h: 2, title: 'Gangguan bekalan air Sabtu', summary: 'Gangguan bekalan air berjadual di sebahagian Petaling dan Klang, 9 pagi hingga 11 malam.' },
  { src: 6, h: 2, title: '周六停水 八打灵巴生部分地区受影响', summary: '上午9时至晚上11时。' },
  { src: 7, h: 2, title: 'Saturday supply disruption in parts of the Klang Valley', summary: 'Parts of Petaling and Klang will be without water from 9am to 11pm.' },

  // --- Other news (not about any post), so the AI has to tell stories apart
  { src: 0, h: 8, title: '槟城新渡轮服务下月启用', summary: '槟城海峡新渡轮将于下月投入服务。' },
  { src: 1, h: 9, title: 'National football team names squad for Asian Cup qualifiers', summary: 'The coach called up three new players.' },
  { src: 1, h: 26, title: 'RON95 price unchanged this week', summary: 'Pump prices for RON95, RON97 and diesel stay the same this week.' },
  { src: 2, h: 7, title: 'Jualan rumah meningkat pada suku ketiga', summary: 'Jumlah transaksi hartanah kediaman naik berbanding tahun lalu.' },
  { src: 3, h: 11, title: 'New MRT feeder bus routes start next week', summary: 'Three new feeder routes will serve stations in Petaling Jaya.' },
  { src: 4, h: 10, title: 'Durian season expected to peak next month', summary: 'Growers in Pahang expect a good harvest.' },
  { src: 4, h: 22, title: 'E-wallet users urged to enable two-factor login', summary: 'Banks reminded users to protect their accounts from scams.' },
  { src: 5, h: 9, title: 'Harga sayur naik selepas hujan lebat', summary: 'Harga sayur di pasar borong meningkat minggu ini.' },
  { src: 6, h: 10, title: '大马羽球队晋级半决赛', summary: '国家羽球男双在公开赛晋级半决赛。' },
  { src: 7, h: 8, title: 'Budget hotel bookings up ahead of school holidays', summary: 'Hotels in Melaka and Penang report higher bookings.' },
];
