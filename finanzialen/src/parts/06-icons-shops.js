    // ---- Item icons: brand badges for shops and services, symbols for everything else ----
    // Symbols the app (and the AI) may choose from; all are in Font Awesome 6 free.
    const ICON_CHOICES = ['fa-house', 'fa-key', 'fa-bolt', 'fa-fire-flame-simple', 'fa-droplet', 'fa-wifi', 'fa-mobile-screen', 'fa-phone',
      'fa-radio', 'fa-tv', 'fa-train-subway', 'fa-bus', 'fa-car', 'fa-gas-pump', 'fa-bicycle', 'fa-plane', 'fa-dumbbell', 'fa-heart-pulse',
      'fa-pills', 'fa-kit-medical', 'fa-tooth', 'fa-glasses', 'fa-basket-shopping', 'fa-cart-shopping', 'fa-bread-slice', 'fa-apple-whole',
      'fa-mug-hot', 'fa-utensils', 'fa-burger', 'fa-pizza-slice', 'fa-couch', 'fa-chair', 'fa-shirt', 'fa-shoe-prints', 'fa-gift',
      'fa-cake-candles', 'fa-champagne-glasses', 'fa-masks-theater', 'fa-film', 'fa-music', 'fa-gamepad', 'fa-book', 'fa-graduation-cap',
      'fa-language', 'fa-shield-halved', 'fa-umbrella', 'fa-plug', 'fa-laptop', 'fa-mask', 'fa-file-lines', 'fa-file-invoice', 'fa-repeat',
      'fa-piggy-bank', 'fa-hand-holding-dollar', 'fa-building-columns', 'fa-briefcase', 'fa-coins', 'fa-people-roof', 'fa-baby', 'fa-paw',
      'fa-scissors', 'fa-spray-can-sparkles', 'fa-soap', 'fa-broom', 'fa-screwdriver-wrench', 'fa-box', 'fa-envelope', 'fa-cloud',
      'fa-robot', 'fa-credit-card', 'fa-receipt', 'fa-tag', 'fa-store', 'fa-seedling', 'fa-hospital',
      'fa-cookie-bite', 'fa-ice-cream', 'fa-wine-bottle', 'fa-bottle-water', 'fa-fish', 'fa-carrot', 'fa-egg', 'fa-cheese', 'fa-lemon',
      'fa-bag-shopping', 'fa-wallet', 'fa-gem', 'fa-ring', 'fa-mosque', 'fa-hand-holding-heart', 'fa-children', 'fa-child', 'fa-school',
      'fa-stethoscope', 'fa-syringe', 'fa-hand-holding-medical', 'fa-car-side', 'fa-taxi', 'fa-motorcycle', 'fa-square-parking', 'fa-truck',
      'fa-truck-fast', 'fa-box-open', 'fa-house-chimney', 'fa-building', 'fa-hotel', 'fa-suitcase', 'fa-ticket', 'fa-hammer', 'fa-paint-roller',
      'fa-lightbulb', 'fa-trash-can', 'fa-sim-card', 'fa-satellite-dish', 'fa-headphones', 'fa-camera', 'fa-print', 'fa-futbol',
      'fa-person-swimming', 'fa-ellipsis'];
    // Shops and services: short label in the brand's colours (no logos are loaded from anywhere).
    const BRANDS = [
      [/netto/i, 'N', '#FFE500', '#E2001A', 'si:netto'], [/edeka/i, 'E', '#1C4E9B', '#FFE500', 'si:edeka'], [/lidl/i, 'L', '#0050AA', '#FFF000', 'si:lidl'],
      [/\baldi\s*talk/i, 'AT', '#00005F', '#22B5EC'], [/\baldi\b/i, 'A', '#00005F', '#F59C00', 'si:aldisud'], [/\brewe\b/i, 'R', '#CC071E', '#FFFFFF'],
      [/kaufland/i, 'K', '#E10915', '#FFFFFF', 'si:kaufland'], [/\bpenny\b/i, 'P', '#CD1414', '#FFED00'], [/\bdm\b|dm-drogerie|drogerie markt/i, 'dm', '#002878', '#FFFFFF', 'si:dm'],
      [/rossmann/i, 'R', '#C3002F', '#FFFFFF', 'si:rossmann'], [/m[üu]ller\b/i, 'M', '#F39200', '#FFFFFF'], [/\baction\b/i, 'A', '#003C8F', '#FFFFFF', 'web:action.com'],
      [/\btedi\b/i, 'T', '#FFDD00', '#003C8F', 'web:tedi.com'], [/\bkodi\b/i, 'K', '#E30613', '#FFFFFF', 'web:kodi.de'], [/woolworth/i, 'W', '#E2001A', '#FFFFFF', 'web:woolworth.de'],
      [/\bikea\b/i, 'IK', '#0058A3', '#FFDB00', 'si:ikea'], [/amazon|\bamzn\b/i, 'a', '#232F3E', '#FF9900', 'web:amazon.de'], [/media\s*markt/i, 'MM', '#DF0000', '#FFFFFF', 'si:mediamarkt'],
      [/saturn/i, 'S', '#F06400', '#FFFFFF', 'si:saturn'], [/shein/i, 'S', '#111111', '#FFFFFF', 'web:shein.com'], [/c\s*&\s*a\b/i, 'C&A', '#1B3A93', '#FFFFFF', 'web:c-and-a.com'],
      [/h\s*&\s*m\b/i, 'H&M', '#E50010', '#FFFFFF', 'si:handm'], [/new\s*yorker/i, 'NY', '#111111', '#FFFFFF', 'web:newyorker.de'], [/deichmann/i, 'D', '#E2001A', '#FFFFFF', 'web:deichmann.com'],
      [/spotify/i, 'S', '#1DB954', '#0B0B0B', 'si:spotify'], [/netflix/i, 'N', '#0B0B0B', '#E50914', 'si:netflix'], [/disney/i, 'D+', '#0B1A6E', '#FFFFFF', 'web:disneyplus.com'],
      [/youtube/i, 'YT', '#FF0000', '#FFFFFF', 'si:youtube'], [/google/i, 'G', '#FFFFFF', '#4285F4', 'si:google'], [/apple|icloud/i, '', '#111111', '#FFFFFF', 'si:apple'],
      [/vodafone/i, 'V', '#E60000', '#FFFFFF', 'si:vodafone'], [/\bo2\b|telef[oó]nica/i, 'O₂', '#0019A5', '#FFFFFF'], [/telekom/i, 'T', '#E20074', '#FFFFFF', 'si:deutschetelekom'],
      [/congstar/i, 'c', '#2B2B2B', '#FFED00', 'web:congstar.de'], [/sparkasse/i, 'S', '#FF0000', '#FFFFFF', 'si:sparkasse'], [/volksbank/i, 'VB', '#003D8F', '#FF6600', 'web:vr.de'],
      [/revolut/i, 'R', '#191C1F', '#FFFFFF', 'si:revolut'], [/\bwise\b/i, 'W', '#9FE870', '#163300', 'si:wise'], [/paypal/i, 'P', '#003087', '#FFFFFF', 'si:paypal'],
      [/deutsche\s*bahn|\bdb\b|\bmo\.?pla\b/i, 'DB', '#EC0016', '#FFFFFF', 'si:deutschebahn'], [/\bswk\b|stadtwerke/i, 'SWK', '#00508F', '#FFFFFF', 'web:swk.de'],
      [/mc\s*fit|rsg\b/i, 'Mc', '#FFD100', '#111111', 'web:mcfit.com'], [/care\s*concept/i, 'CC', '#0A6E9E', '#FFFFFF', 'web:care-concept.de'], [/fintiba/i, 'F', '#5B2D8E', '#FFFFFF', 'web:fintiba.com'],
      [/claude|anthropic/i, 'C', '#D97757', '#FFFFFF', 'si:claude'], [/xiaomi/i, 'mi', '#FF6900', '#FFFFFF', 'si:xiaomi'], [/payback/i, 'P', '#0046AA', '#FFFFFF', 'si:payback'],
      [/mcdonald/i, 'M', '#DA291C', '#FFC72C', 'si:mcdonalds'], [/\bkfc\b/i, 'KFC', '#A3080C', '#FFFFFF', 'si:kfc'], [/burger\s*king/i, 'BK', '#F5EBDC', '#D62300', 'si:burgerking'],
      [/lieferando/i, 'L', '#FF8000', '#FFFFFF', 'web:lieferando.de'], [/wolt/i, 'W', '#00C2E8', '#FFFFFF', 'web:wolt.com'], [/\bdhl\b/i, 'DHL', '#FFCC00', '#D40511', 'si:dhl'],
      [/deutsche\s*post/i, 'P', '#FFCC00', '#111111', 'si:deutschepost'], [/rundfunk|\bard\b|\bzdf\b/i, 'ARD', '#00305E', '#FFFFFF', 'web:rundfunkbeitrag.de']
    ];
    const KEYWORD_ICONS = [
      [/miete|rent|wohnung|hause?\b/i, 'fa-house'], [/kaution|deposit/i, 'fa-key'], [/strom|electric/i, 'fa-bolt'],
      [/gas\b|heiz|heating/i, 'fa-fire-flame-simple'], [/wasser|water/i, 'fa-droplet'], [/internet|wlan|wifi|festnetz|kabel/i, 'fa-wifi'],
      [/handy|mobil|phone|s\d\d\s*ultra/i, 'fa-mobile-screen'], [/radio|rundfunk/i, 'fa-radio'], [/ticket|transport|bahn|bus\b|öpnv/i, 'fa-train-subway'],
      [/auto\b|\bcar\b|tank|benzin/i, 'fa-gas-pump'], [/gym|fitness|sport/i, 'fa-dumbbell'], [/apotheke|pharm|medik|medic/i, 'fa-pills'],
      [/gesundheit|health|arzt|doctor/i, 'fa-heart-pulse'], [/zahn|dent/i, 'fa-tooth'], [/lebensmittel|grocer|supermarkt|markt|einkauf/i, 'fa-basket-shopping'],
      [/bäcker|baecker|bakery|brot/i, 'fa-bread-slice'], [/mate|kaffee|coffee|tee\b|tea\b/i, 'fa-mug-hot'], [/essen|restaurant|food|imbiss|döner/i, 'fa-utensils'],
      [/hausrat|haushalt|household|möbel|furniture|sofa/i, 'fa-couch'], [/kleidung|cloth|apparel|schuh/i, 'fa-shirt'], [/geschenk|gift/i, 'fa-gift'],
      [/unterhaltung|kino|cinema|entertain|freizeit/i, 'fa-masks-theater'], [/b2|exam|prüfung|fsp|ausbildung|kurs|schule|school|uni/i, 'fa-graduation-cap'],
      [/versicherung|insurance|haftpflicht|liability/i, 'fa-shield-halved'], [/electronic|elektronik/i, 'fa-plug'], [/stolen|lost|gestohlen|verloren/i, 'fa-mask'],
      [/paper|papier|amt\b|behörde|dokument/i, 'fa-file-lines'], [/saving|spar(en|konto)?\b|rücklage/i, 'fa-piggy-bank'],
      [/sister|schwester|loan|darlehen|repayment|rückzahlung|schuld/i, 'fa-hand-holding-dollar'], [/sperrkonto|allowance|blocked/i, 'fa-building-columns'],
      [/arbeit|gehalt|lohn|salary|job/i, 'fa-briefcase'], [/side income|nebenein|bonus|petty/i, 'fa-coins'], [/mother|mutter|family|familie|eltern/i, 'fa-people-roof'],
      [/friseur|haircut|barber/i, 'fa-scissors'], [/kosmetik|beauty|parfum/i, 'fa-spray-can-sparkles'], [/haustier|pet\b|katze|hund/i, 'fa-paw'],
      [/baby|kind|kita/i, 'fa-baby'], [/kuchen|cake|torte|konditor/i, 'fa-cake-candles'], [/kiosk|büdchen/i, 'fa-store'],
      [/paket|parcel|post\b|versand/i, 'fa-box'], [/spende|zakat|sadaqa|donation/i, 'fa-hand-holding-heart'], [/moschee|mosque/i, 'fa-mosque'],
      [/taxi|uber\b|bolt\b/i, 'fa-taxi'], [/parken|parking|parkhaus/i, 'fa-square-parking'], [/hotel|unterkunft/i, 'fa-hotel'],
      [/eis\b|ice\s*cream|gelato/i, 'fa-ice-cream'], [/getränk|drinks?\b|wasser\s*kiste/i, 'fa-bottle-water'], [/fisch|fish/i, 'fa-fish'],
      [/schmuck|jewel/i, 'fa-gem'], [/müll|trash|abfall/i, 'fa-trash-can'], [/werkzeug|baumarkt|tools?\b|renovier/i, 'fa-hammer'], [/reise|urlaub|travel|flug/i, 'fa-plane'], [/abo\b|subscription/i, 'fa-repeat'], [/sonstig|other|misc/i, 'fa-ellipsis']
    ];
    const GROUP_ICONS = { personal: 'fa-user', kids: 'fa-children', housing: 'fa-house', bills: 'fa-file-invoice', subs: 'fa-repeat', insurance: 'fa-shield-halved', groceries: 'fa-basket-shopping',
      household: 'fa-couch', clothing: 'fa-shirt', leisure: 'fa-champagne-glasses', oneoff: 'fa-tag', transport: 'fa-train-subway', health: 'fa-heart-pulse',
      education: 'fa-graduation-cap', fees: 'fa-building-columns', family: 'fa-people-roof' };
    // Brand first (a shop name is most specific), then a keyword symbol; null when nothing matches.
    // Shops, online stores and services common in Germany (NRW), offered when searching for an item.
    const MERCHANTS = [
      ["Aldi Nord", 'groceries', "aldi-nord.de"], ["Aldi Süd", 'groceries', "aldi-sued.de"], ["Lidl", 'groceries', "lidl.de"], ["Rewe", 'groceries', "rewe.de"],
      ["Rewe City", 'groceries', "rewe.de"], ["Edeka", 'groceries', "edeka.de"], ["E center", 'groceries', "edeka.de"], ["Marktkauf", 'groceries', "marktkauf.de"],
      ["Netto", 'groceries', "netto-online.de"], ["Penny", 'groceries', "penny.de"], ["Kaufland", 'groceries', "kaufland.de"], ["HIT", 'groceries', "hit.de"],
      ["Combi", 'groceries', "combi.de"], ["Globus", 'groceries', "globus.de"], ["Norma", 'groceries', "norma-online.de"], ["K+K", 'groceries', "kuk.de"],
      ["nahkauf", 'groceries', "nahkauf.de"], ["Denns BioMarkt", 'groceries', "denns-biomarkt.de"], ["Alnatura", 'groceries', "alnatura.de"], ["basic Bio", 'groceries', "basicbio.de"],
      ["Trinkgut", 'groceries', "trinkgut.de"], ["Getränke Hoffmann", 'groceries', "getraenke-hoffmann.de"], ["Fristo", 'groceries', "fristo.de"], ["Mix Markt", 'groceries', "mixmarkt.eu"],
      ["Asia Markt", 'groceries'], ["Türkischer Markt", 'groceries'], ["Wochenmarkt", 'groceries'], ["Bäckerei", 'groceries'],
      ["Metzgerei", 'groceries'], ["Bäckerei Sommer", 'groceries', "baeckerei-sommer.de", ["sommer", "sommer bäckerei", "sommer backerei", "baeckerei sommer"]],
      ["Bäckerei Büsch", 'groceries', "baeckerei-buesch.de", ["büsch", "busch", "buesch", "busch bäckerei", "backerei busch"]], ["Malzers", 'groceries', "malzers.de", ["malzers backstube"]], ["Kamps", 'groceries', "kamps.de"], ["BackWerk", 'groceries', "back-werk.de"], ["Rewe Lieferservice", 'groceries', "shop.rewe.de"],
      ["Picnic", 'groceries', "picnic.app"], ["Flink", 'groceries', "goflink.com"], ["Knuspr", 'groceries', "knuspr.de"], ["HelloFresh", 'groceries', "hellofresh.de"],
      ["Too Good To Go", 'groceries', "toogoodtogo.com"], ["dm", 'groceries', "dm.de"], ["Rossmann", 'groceries', "rossmann.de"], ["Müller", 'groceries', "mueller.de"],
      ["Apotheke", 'groceries'], ["DocMorris", 'groceries', "docmorris.de"], ["Shop Apotheke", 'groceries', "shop-apotheke.com"], ["Action", 'household', "action.com"],
      ["TEDi", 'household', "tedi.com"], ["KiK", 'clothing|household', "kik.de"], ["Woolworth", 'household', "woolworth.de"], ["KODi", 'household', "kodi.de"],
      ["Tchibo", 'household', "tchibo.de"], ["Depot", 'household', "depot-online.com"], ["Søstrene Grene", 'household', "sostrenegrene.com"], ["Mäc-Geiz", 'household', "maec-geiz.de"],
      ["Thomas Philipps", 'household', "thomas-philipps.de"], ["NKD", 'clothing|household', "nkd.com"], ["Takko", 'clothing|household', "takko.com"], ["Ernsting's family", 'clothing|household', "ernstings-family.de"],
      ["Primark", 'clothing|household', "primark.com"], ["H&M", 'clothing|household', "hm.com"], ["C&A", 'clothing|household', "c-and-a.com"], ["Zara", 'clothing|household', "zara.com"],
      ["New Yorker", 'clothing|household', "newyorker.de"], ["Deichmann", 'clothing|household', "deichmann.com"], ["Snipes", 'clothing|household', "snipes.com"], ["TK Maxx", 'clothing|household', "tkmaxx.de"],
      ["Decathlon", 'household', "decathlon.de"], ["Intersport", 'household', "intersport.de"], ["IKEA", 'household', "ikea.com"], ["Poco", 'household', "poco.de"],
      ["Roller", 'household', "roller.de"], ["XXXLutz", 'household', "xxxlutz.de"], ["Höffner", 'household', "hoeffner.de"], ["porta", 'household', "porta.de"],
      ["Möbel Boss", 'household', "moebel-boss.de"], ["JYSK", 'household', "jysk.de"], ["OBI", 'household', "obi.de"], ["Bauhaus", 'household', "bauhaus.info"],
      ["Hornbach", 'household', "hornbach.de"], ["toom", 'household', "toom.de"], ["hagebaumarkt", 'household', "hagebau.de"], ["MediaMarkt", 'household', "mediamarkt.de"],
      ["Saturn", 'household', "saturn.de"], ["expert", 'household', "expert.de"], ["Euronics", 'household', "euronics.de"], ["Conrad", 'household', "conrad.de"],
      ["Apple Store", 'household', "apple.com"], ["Amazon", 'household', "amazon.de"], ["eBay", 'household', "ebay.de"], ["Kleinanzeigen", 'household', "kleinanzeigen.de"],
      ["Zalando", 'household', "zalando.de"], ["Otto", 'household', "otto.de"], ["Temu", 'household', "temu.com"], ["Shein", 'household', "shein.com"],
      ["AliExpress", 'household', "aliexpress.com"], ["About You", 'household', "aboutyou.de"], ["Vinted", 'household', "vinted.de"], ["Etsy", 'household', "etsy.com"],
      ["PayPal", 'household', "paypal.com"], ["Klarna", 'household', "klarna.com"], ["DHL", 'household', "dhl.de"], ["Deutsche Post", 'household', "deutschepost.de"],
      ["Hermes", 'household', "myhermes.de"], ["DPD", 'household', "dpd.com"], ["GLS", 'household', "gls-pakete.de"], ["UPS", 'household', "ups.com"],
      ["McDonald's", 'leisure', "mcdonalds.de"], ["Burger King", 'leisure', "burgerking.de"], ["KFC", 'leisure', "kfc.de"], ["Subway", 'leisure', "subway.com"],
      ["Domino's", 'leisure', "dominos.de"], ["Pizza Hut", 'leisure', "pizzahut.de"], ["Starbucks", 'leisure', "starbucks.de"], ["Dunkin'", 'leisure', "dunkin.de"],
      ["Vapiano", 'leisure', "vapiano.de"], ["Nordsee", 'leisure', "nordsee.com"], ["Lieferando", 'leisure', "lieferando.de"], ["Wolt", 'leisure', "wolt.com"],
      ["Uber Eats", 'leisure', "ubereats.com"], ["Dönerladen", 'leisure'], ["Restaurant", 'leisure'], ["Café", 'leisure'],
      ["Kino", 'leisure'], ["CinemaxX", 'leisure', "cinemaxx.de"], ["UCI Kinowelt", 'leisure', "uci-kinowelt.de"], ["Eventim", 'leisure', "eventim.de"],
      ["Thalia", 'leisure', "thalia.de"], ["Mayersche", 'leisure', "mayersche.de"], ["Deutsche Bahn", 'transport', "bahn.de"], ["Deutschlandticket", 'transport', "bahn.de"],
      ["Rheinbahn", 'transport', "rheinbahn.de"], ["KVB", 'transport', "kvb.koeln"], ["Ruhrbahn", 'transport', "ruhrbahn.de"], ["BOGESTRA", 'transport', "bogestra.de"],
      ["DSW21", 'transport', "dsw21.de"], ["VRR", 'transport', "vrr.de"], ["FlixBus", 'transport', "flixbus.de"], ["Uber", 'transport', "uber.com"],
      ["Bolt", 'transport', "bolt.eu"], ["FreeNow", 'transport', "free-now.com"], ["Tier", 'transport', "tier.app"], ["Lime", 'transport', "li.me"],
      ["Aral", 'transport', "aral.de"], ["Shell", 'transport', "shell.de"], ["Esso", 'transport', "esso.de"], ["JET", 'transport', "jet-tankstellen.de"],
      ["TotalEnergies", 'transport', "totalenergies.de"], ["Netflix", 'subs', "netflix.com"], ["Spotify", 'subs', "spotify.com"], ["Disney+", 'subs', "disneyplus.com"],
      ["Amazon Prime", 'subs', "amazon.de"], ["YouTube Premium", 'subs', "youtube.com"], ["Apple iCloud", 'subs', "apple.com"], ["Google One", 'subs', "one.google.com"],
      ["DAZN", 'subs', "dazn.com"], ["Sky", 'subs', "sky.de"], ["WOW", 'subs', "wowtv.de"], ["Audible", 'subs', "audible.de"],
      ["ChatGPT", 'subs', "openai.com"], ["Claude", 'subs', "claude.ai"], ["Microsoft 365", 'subs', "microsoft.com"], ["Adobe", 'subs', "adobe.com"],
      ["PlayStation Plus", 'subs', "playstation.com"], ["Xbox Game Pass", 'subs', "xbox.com"], ["Telekom", 'bills', "telekom.de"], ["Vodafone", 'bills', "vodafone.de"],
      ["O2", 'bills', "o2online.de"], ["1&1", 'bills', "1und1.de"], ["congstar", 'bills', "congstar.de"], ["Aldi Talk", 'bills', "alditalk.de"],
      ["Lidl Connect", 'bills', "lidl-connect.de"], ["fraenk", 'bills', "fraenk.de"], ["Rundfunkbeitrag", 'bills', "rundfunkbeitrag.de"], ["Stadtwerke", 'bills'],
      ["E.ON", 'bills', "eon.de"], ["RWE", 'bills', "rwe.com"], ["EnBW", 'bills', "enbw.com"], ["Vattenfall", 'bills', "vattenfall.de"],
      ["Tibber", 'bills', "tibber.com"], ["Octopus Energy", 'bills', "octopusenergy.de"], ["AOK", 'insurance', "aok.de"], ["TK Techniker", 'insurance', "tk.de"],
      ["Barmer", 'insurance', "barmer.de"], ["DAK", 'insurance', "dak.de"], ["IKK", 'insurance', "ikk-classic.de"], ["HUK-Coburg", 'insurance', "huk.de"],
      ["Allianz", 'insurance', "allianz.de"], ["Die Haftpflichtkasse", 'insurance', "haftpflichtkasse.de", ["haftpflichtkasse", "haftpflicht kasse"]], ["AXA", 'insurance', "axa.de"], ["ERGO", 'insurance', "ergo.de"], ["Check24", 'insurance', "check24.de"],
      ["Care Concept", 'insurance', "care-concept.de"], ["Gold's Gym", 'health|leisure', "goldsgym.de", ["golds gym", "gold's", "goldsgym"]], ["John Reed", 'health|leisure', "johnreed.fitness"], ["Kieser Training", 'health|leisure', "kieser.com", ["kieser"]], ["Mrs.Sporty", 'health|leisure', "mrssporty.de", ["mrs sporty"]], ["EasyFit", 'health|leisure', "easyfit.de", ["easy fit"]], ["Fit Star", 'health|leisure', "fit-star.de", ["fitstar"]], ["Holmes Place", 'health|leisure', "holmesplace.de"], ["Ai Fitness", 'health|leisure', "aifitness.de"], ["McFit", 'health', "mcfit.com"], ["FitX", 'health', "fitx.de"], ["Fitness First", 'health', "fitnessfirst.de"],
      ["clever fit", 'health', "clever-fit.com"], ["Urban Sports Club", 'health', "urbansportsclub.com"], ["Arzt", 'health'], ["Zahnarzt", 'health'],
      ["Optiker", 'health'], ["Fielmann", 'health', "fielmann.de"], ["Sparkasse", 'fees', "sparkasse.de"], ["Volksbank", 'fees', "vr.de"],
      ["Revolut", 'fees', "revolut.com"], ["Wise", 'fees', "wise.com"], ["N26", 'fees', "n26.com"], ["ING", 'fees', "ing.de"],
      ["Commerzbank", 'fees', "commerzbank.de"], ["Deutsche Bank", 'fees', "deutsche-bank.de"], ["Postbank", 'fees', "postbank.de"], ["Western Union", 'fees', "westernunion.com"],
      ["Ria", 'fees', "riamoneytransfer.com"],
      // Everyday life in NRW beyond shops: childcare, offices, car, leisure, pets, health – and incomes.
      ["Kita-Beitrag", 'kids|family|education|oneoff', null, ["kita", "keta", "kindergarten", "kiga", "kindertagesstätte", "روضة"]], ["Kita Essensgeld", 'kids|family|education|oneoff', null, ["kita", "keta", "mittagessen"]], ["Tagesmutter", 'kids|family|education|oneoff', null, ["tagespflege", "kinderbetreuung"]],
      ["OGS", 'kids|family|education|oneoff', null, ["offene ganztagsschule", "ganztag"]], ["Schulessen", 'kids|family|education|oneoff', null, ["mensa", "mittagessen schule"]], ["Schulbedarf", 'kids|family|education|oneoff', null, ["schulsachen", "hefte", "ranzen"]],
      ["Klassenfahrt", 'kids|family|education|oneoff', null, ["ausflug schule"]], ["Babysitter", 'kids|family|education|oneoff', null, []], ["Windeln", 'kids|family|education|oneoff', null, ["pampers", "diapers"]],
      ["Babynahrung", 'kids|family|education|oneoff', null, ["hipp", "milupa", "aptamil"]], ["Kinderkleidung", 'clothing|kids|family|household', null, []], ["Spielzeug", 'kids|family|education|oneoff', null, ["toys", "spielwaren"]],
      ["Smyths Toys", 'kids|family|education|oneoff', "smythstoys.com", ["spielwaren"]], ["myToys", 'kids|family|education|oneoff', "mytoys.de", []], ["BabyOne", 'kids|family|education|oneoff', "babyone.de", ["baby"]],
      ["Kinderarzt", 'kids|family|education|oneoff', null, ["pädiater"]], ["Musikschule", 'kids|family|education|oneoff', null, []], ["Schwimmkurs", 'kids|family|education|oneoff', null, []],
      ["Bürgeramt", 'oneoff|bills', null, ["ausweis", "pass", "meldebescheinigung"]], ["Ausländerbehörde", 'oneoff|bills', null, ["aufenthaltstitel", "visum", "eat"]], ["Standesamt", 'oneoff|bills', null, ["urkunde", "heirat"]],
      ["Führerschein", 'oneoff|bills', null, ["fahrschule"]], ["Übersetzung", 'oneoff|bills', null, ["übersetzer", "beglaubigung"]], ["Notar", 'oneoff|bills', null, []],
      ["Anwalt", 'oneoff|bills', null, ["rechtsanwalt"]], ["Steuerberater", 'oneoff|bills', null, ["lohnsteuerhilfe"]], ["Umzug", 'oneoff|bills', null, ["umzugskarton", "transporter"]],
      ["Handwerker", 'oneoff|bills', null, []], ["Schlüsseldienst", 'oneoff|bills', null, []], ["Copyshop", 'oneoff|bills', null, ["kopien", "drucken"]],
      ["Passfotos", 'oneoff|bills', null, ["foto"]], ["Nebenkosten", 'bills|housing', null, ["betriebskosten", "nachzahlung"]], ["Hausgeld", 'bills|housing', null, []],
      ["Wasser", 'bills|housing', null, ["stadtwerke wasser"]], ["Müllgebühren", 'bills|housing', null, ["abfall"]], ["Kfz-Steuer", 'bills|housing', null, ["auto steuer"]],
      ["GEZ", 'bills|housing', null, ["rundfunk", "ard zdf"]], ["Parken", 'transport', null, ["parkhaus", "parkticket", "contipark"]], ["Waschanlage", 'transport', null, ["autowäsche"]],
      ["Werkstatt", 'transport', null, ["reparatur", "tüv"]], ["A.T.U", 'transport', "atu.de", ["reifen"]], ["ADAC", 'transport', "adac.de", []],
      ["TÜV", 'transport', null, ["hu", "dekra"]], ["Fahrrad", 'transport', null, ["fahrradladen", "rad"]], ["Ryanair", 'transport', "ryanair.com", ["flug"]],
      ["Eurowings", 'transport', "eurowings.com", ["flug"]], ["Lufthansa", 'transport', "lufthansa.com", ["flug"]], ["Turkish Airlines", 'transport', "turkishairlines.com", ["flug"]],
      ["Pegasus", 'transport', "flypgs.com", ["flug"]], ["FlixTrain", 'transport', "flixtrain.de", []], ["BlaBlaCar", 'transport', "blablacar.de", []],
      ["Sixt", 'transport', "sixt.de", ["mietwagen"]], ["Share Now", 'transport', "share-now.com", ["carsharing"]], ["Miles", 'transport', "miles-mobility.com", ["carsharing"]],
      ["Booking.com", 'leisure', "booking.com", ["hotel"]], ["Airbnb", 'leisure', "airbnb.de", ["urlaub"]], ["Hotel", 'leisure', null, []],
      ["Phantasialand", 'leisure', "phantasialand.de", ["freizeitpark"]], ["Movie Park", 'leisure', "movieparkgermany.de", ["freizeitpark"]], ["Zoo", 'leisure', null, ["tierpark"]],
      ["Schwimmbad", 'leisure', null, ["hallenbad", "freibad"]], ["Museum", 'leisure', null, []], ["Bowling", 'leisure', null, []],
      ["Shisha Bar", 'leisure', null, ["shisha"]], ["Kiosk", 'leisure', null, ["trinkhalle", "büdchen"]], ["Lotto", 'leisure', null, ["lottoannahme"]],
      ["Friseur", 'leisure', null, ["barbier", "barber", "haare"]], ["Geschenke", 'leisure', null, ["geschenk"]], ["Blumen", 'leisure', null, ["blumenladen"]],
      ["Spende", 'leisure', null, ["zakat", "sadaqa", "donation"]], ["Moschee", 'leisure', null, ["mosque"]], ["Kirche", 'leisure', null, []],
      ["Verein", 'leisure', null, ["mitgliedsbeitrag", "sportverein"]], ["Steam", 'leisure', "steampowered.com", ["games"]], ["Galeria", 'leisure', "galeria.de", ["kaufhof", "karstadt"]],
      
      ["Jack & Jones", 'clothing|household', "jackjones.com", ["jack and jones", "jack&jones", "jack jones", "jackjones", "j&j"]], ["Only", 'clothing|household', "only.com", ["only store"]], ["Vero Moda", 'clothing|household', "veromoda.com", ["veromoda"]], ["s.Oliver", 'clothing|household', "soliver.de", ["s oliver", "soliver"]], ["Esprit", 'clothing|household', "esprit.de"], ["Tom Tailor", 'clothing|household', "tom-tailor.de", ["tomtailor"]], ["Mango", 'clothing|household', "mango.com"], ["Bershka", 'clothing|household', "bershka.com"], ["Pull&Bear", 'clothing|household', "pullandbear.com", ["pull and bear", "pull & bear"]], ["Stradivarius", 'clothing|household', "stradivarius.com"], ["Massimo Dutti", 'clothing|household', "massimodutti.com"], ["Zara Home", 'clothing|household', "zarahome.com"], ["COS", 'clothing|household', "cos.com", ["cos store"]], ["Reserved", 'clothing|household', "reserved.com"], ["Sinsay", 'clothing|household', "sinsay.com"], ["Pepco", 'clothing|household', "pepco.de"], ["Uniqlo", 'clothing|household', "uniqlo.com"], ["Asos", 'clothing|household', "asos.com"], ["Bonprix", 'clothing|household', "bonprix.de"], ["Orsay", 'clothing|household', "orsay.com"], ["Gina Tricot", 'clothing|household', "ginatricot.com"], ["Calzedonia", 'clothing|household', "calzedonia.com"], ["Intimissimi", 'clothing|household', "intimissimi.com"], ["Tezenis", 'clothing|household', "tezenis.com"], ["Hunkemöller", 'clothing|household', "hunkemoller.de", ["hunkemoller", "hunkemoeller"]], ["Hollister", 'clothing|household', "hollisterco.com"], ["Abercrombie & Fitch", 'clothing|household', "abercrombie.com", ["abercrombie"]], ["Levi's", 'clothing|household', "levi.com", ["levis", "levi"]], ["Tommy Hilfiger", 'clothing|household', "tommy.com", ["tommy"]], ["Calvin Klein", 'clothing|household', "calvinklein.de"], ["Hugo Boss", 'clothing|household', "hugoboss.com", ["boss", "hugo"]], ["Lacoste", 'clothing|household', "lacoste.com"], ["Superdry", 'clothing|household', "superdry.de"], ["Breuninger", 'clothing|household', "breuninger.com"], ["Jack Wolfskin", 'clothing|household', "jack-wolfskin.de", ["wolfskin"]], ["Nike", 'clothing|household', "nike.com"], ["Adidas", 'clothing|household', "adidas.de"], ["Puma", 'clothing|household', "puma.com"], ["Foot Locker", 'clothing|household', "footlocker.de", ["footlocker"]], ["JD Sports", 'clothing|household', "jdsports.de", ["jd"]], ["SportScheck", 'clothing|household', "sportscheck.com", ["sport scheck"]], ["Görtz", 'clothing|household', "goertz.de", ["goertz"]], ["Skechers", 'clothing|household', "skechers.de"], ["New Balance", 'clothing|household', "newbalance.de"], ["Flying Tiger", 'household', "flyingtiger.com", ["tiger"]], ["Nanu-Nana", 'household', "nanu-nana.de", ["nanu nana"]], ["Lush", 'household', "lush.com"], ["Rituals", 'household', "rituals.com"], ["The Body Shop", 'household', "thebodyshop.com", ["body shop"]], ["Lego", 'household', "lego.com"], ["Gravis", 'household', "gravis.de"], ["Samsung", 'household', "samsung.com"], ["Xiaomi", 'household', "mi.com", ["mi store"]],
      ["Peek & Cloppenburg", 'leisure', "peek-cloppenburg.de", []], ["Douglas", 'leisure', "douglas.de", ["parfüm"]], ["Bijou Brigitte", 'leisure', "bijou-brigitte.com", []],
      ["Fressnapf", 'household', "fressnapf.de", ["tierfutter"]], ["Das Futterhaus", 'household', "futterhaus.de", ["tierfutter"]], ["Zooplus", 'household', "zooplus.de", ["tierfutter"]],
      ["Tierarzt", 'household', null, ["vet"]], ["Waschsalon", 'household', null, ["wäsche"]], ["Reinigung", 'household', null, ["textilreinigung"]],
      ["Schneiderei", 'household', null, ["änderung"]], ["Schuster", 'household', null, ["schuhreparatur"]], ["Handyreparatur", 'household', null, ["display"]],
      ["Cyberport", 'household', "cyberport.de", []], ["notebooksbilliger", 'household', "notebooksbilliger.de", []], ["Galaxus", 'household', "galaxus.de", []],
      ["Mister Spex", 'household', "misterspex.de", ["brille"]], ["Apollo Optik", 'household', "apollo.de", ["brille"]], ["Dänisches Bettenlager", 'household', "jysk.de", ["jysk"]],
      ["Hammer", 'household', "hammer-zuhause.de", ["heimtex"]], ["Möbel Höffner", 'household', "hoeffner.de", []], ["Matratze", 'household', null, []],
      ["Haushaltsgeräte", 'household', null, ["waschmaschine", "kühlschrank"]], ["Physiotherapie", 'health|groceries', null, ["physio", "krankengymnastik"]], ["Krankenhaus", 'health|groceries', null, ["zuzahlung"]],
      ["Hausarzt", 'health|groceries', null, ["arzt"]], ["Frauenarzt", 'health|groceries', null, ["gynäkologe"]], ["Hebamme", 'health|groceries', null, []],
      ["Medikamente", 'health|groceries', null, ["rezept", "zuzahlung"]], ["Gehalt", 'income', null, ["lohn", "salary", "راتب"]], ["Kindergeld", 'income', null, ["familienkasse"]],
      ["Elterngeld", 'income', null, []], ["Kinderzuschlag", 'income', null, ["kiz"]], ["Wohngeld", 'income', null, []],
      ["Bürgergeld", 'income', null, ["jobcenter"]], ["BAföG", 'income', null, ["bafög"]], ["Minijob", 'income', null, ["520", "nebenjob"]],
      ["Werkstudent", 'income', null, []], ["Arbeitslosengeld", 'income', null, ["alg", "agentur für arbeit"]], ["Krankengeld", 'income', null, []],
      ["Mutterschaftsgeld", 'income', null, []], ["Steuererstattung", 'income', null, ["finanzamt", "steuer zurück"]], ["Rückerstattung", 'income', null, ["erstattung", "refund"]],
      ["Pfand", 'income', null, ["leergut"]], ["Verkauf Kleinanzeigen", 'income', null, ["kleinanzeigen", "vinted"]], ["Geschenk erhalten", 'income', null, ["geld geschenk"]],
      ["Sperrkonto", 'income', null, ["fintiba", "expatrio", "coracle"]], ["Stipendium", 'income', null, ["daad"]], ["Zinsen", 'income', null, ["interest"]]
    ];
    // Short explanations shown when a suggestion is picked: [German, English, Arabic].
    const GROUP_INFO = {"groceries": ["Lebensmittel, Getränke oder Drogerie – Supermarkt, Discounter, Drogeriemarkt oder Lieferdienst.", "Food, drinks or drugstore items – a supermarket, discounter, drugstore or delivery service.", "طعام أو مشروبات أو مستلزمات صيدلية/عناية – سوبرماركت أو محل مخفّض أو دروغري أو خدمة توصيل."], "household": ["Haushalt, Kleidung, Möbel, Elektronik oder Online-Shopping, auch Paketdienste.", "Household goods, clothes, furniture, electronics or online shopping, including parcel services.", "أدوات منزلية أو ملابس أو أثاث أو إلكترونيات أو تسوق إلكتروني، وكذلك شركات الطرود."], "leisure": ["Essen gehen, Freizeit, Ausflüge, Urlaub und Persönliches.", "Eating out, free time, trips, holidays and personal things.", "الأكل خارج البيت والترفيه والرحلات والعطلات والأمور الشخصية."], "transport": ["Bus, Bahn, Taxi, Auto, Tanken, Flüge und alles rund ums Unterwegssein.", "Bus, train, taxi, car, fuel, flights – everything about getting around.", "الباص والقطار والتاكسي والسيارة والوقود والطيران – كل ما يخص التنقل."], "subs": ["Ein Abo, das jeden Monat oder jedes Jahr automatisch abgebucht wird.", "A subscription that is charged automatically every month or year.", "اشتراك يُخصم تلقائيًا كل شهر أو كل سنة."], "bills": ["Eine feste Rechnung: Telefon, Internet, Strom, Gas oder Gebühren für die Wohnung.", "A regular bill: phone, internet, electricity, gas or charges for the flat.", "فاتورة ثابتة: هاتف أو إنترنت أو كهرباء أو غاز أو رسوم السكن."], "insurance": ["Eine Krankenkasse oder Versicherung.", "A health insurer or another insurance.", "تأمين صحي (Krankenkasse) أو تأمين آخر."], "health": ["Gesundheit und Sport: Ärzte, Therapie, Fitnessstudio, Brillen.", "Health and sport: doctors, therapy, gym, glasses.", "الصحة والرياضة: أطباء وعلاج ونادي رياضي ونظارات."], "fees": ["Eine Bank oder ein Dienst für Geldüberweisungen – meist Kontogebühren.", "A bank or money-transfer service – usually account fees.", "بنك أو خدمة تحويل أموال – غالبًا رسوم الحساب."], "kids": ["Kosten für Kinder: Betreuung, Schule, Kleidung, Spielzeug.", "Costs for children: childcare, school, clothes, toys.", "تكاليف الأطفال: الرعاية والمدرسة والملابس والألعاب."], "oneoff": ["Amt, Papiere oder eine Dienstleistung – meist eine einmalige Ausgabe.", "Office, paperwork or a service – usually a one-time cost.", "دائرة حكومية أو أوراق أو خدمة – غالبًا مصروف لمرة واحدة."], "income": ["Geld, das reinkommt.", "Money coming in.", "مال وارد."]};
    const MERCHANT_INFO = {"Kita-Beitrag": ["Monatlicher Elternbeitrag für die Kita (Kindertagesstätte). Die Höhe legt die Stadt nach Einkommen fest; in NRW sind die letzten zwei Kita-Jahre vor der Schule beitragsfrei.", "Monthly parents' fee for the Kita (daycare/kindergarten). The city sets it by income; in NRW the last two Kita years before school are free.", "الرسوم الشهرية للروضة (Kita). تحددها البلدية حسب الدخل، وفي ولاية NRW تكون آخر سنتين قبل المدرسة مجانيتين."], "Kita Essensgeld": ["Geld für das Mittagessen in der Kita, zusätzlich zum Elternbeitrag.", "Money for lunch at the Kita, on top of the parents' fee.", "مبلغ وجبة الغداء في الروضة، إضافة إلى الرسوم الشهرية."], "Tagesmutter": ["Kinderbetreuung bei einer Tagesmutter/einem Tagesvater (Kindertagespflege), oft für Kinder unter 3.", "Childcare by a registered childminder (Kindertagespflege), often for children under 3.", "رعاية الطفل عند مربية معتمدة في بيتها، غالبًا للأطفال تحت 3 سنوات."], "OGS": ["Offene Ganztagsschule: Betreuung nach dem Unterricht in der Grundschule, mit Elternbeitrag.", "Open all-day school: afternoon care at primary school, with a parents' fee.", "الرعاية بعد الدوام في المدرسة الابتدائية (OGS)، برسوم شهرية."], "Schulessen": ["Mittagessen in der Schule (Mensa).", "Lunch at school (canteen).", "وجبة الغداء في المدرسة."], "Schulbedarf": ["Hefte, Stifte, Ranzen und andere Schulsachen.", "Notebooks, pens, school bag and other school things.", "دفاتر وأقلام وحقيبة ومستلزمات مدرسية."], "Klassenfahrt": ["Ausflug oder Reise mit der Schulklasse.", "A school trip with the class.", "رحلة مدرسية مع الصف."], "Windeln": ["Windeln für das Baby.", "Nappies/diapers for the baby.", "حفاضات للطفل."], "Babynahrung": ["Milch, Brei und Gläschen für das Baby.", "Formula, porridge and jars for the baby.", "حليب وأطعمة الأطفال."], "Kinderarzt": ["Kinderärztin/Kinderarzt – Kosten fallen meist nur für Extras an.", "Paediatrician – usually costs only for extras.", "طبيب أطفال – غالبًا تكاليف إضافية فقط."], "Bürgeramt": ["Amt der Stadt für Ausweis, Reisepass, Anmeldung der Wohnung und Bescheinigungen.", "City office for ID card, passport, registering your address and certificates.", "دائرة البلدية للهوية وجواز السفر وتسجيل السكن والشهادات."], "Ausländerbehörde": ["Amt für Aufenthaltstitel und Visa; Gebühren z. B. für den elektronischen Aufenthaltstitel (eAT).", "Immigration office for residence permits and visas; fees e.g. for the electronic residence card (eAT).", "دائرة الأجانب للإقامات والفيز؛ رسوم مثل بطاقة الإقامة الإلكترونية (eAT)."], "Standesamt": ["Amt für Geburt, Ehe und Urkunden.", "Registry office for births, marriages and certificates.", "دائرة الأحوال المدنية للولادة والزواج والوثائق."], "Führerschein": ["Fahrschule, Prüfung oder Umschreibung des Führerscheins.", "Driving school, test or converting a driving licence.", "مدرسة القيادة أو الامتحان أو تبديل رخصة القيادة."], "Übersetzung": ["Beglaubigte Übersetzung von Dokumenten.", "Certified translation of documents.", "ترجمة محلفة للوثائق."], "Notar": ["Notar für Beglaubigungen und Verträge.", "Notary for certifications and contracts.", "كاتب عدل للتصديقات والعقود."], "Steuerberater": ["Hilfe bei der Steuererklärung (Steuerberater oder Lohnsteuerhilfeverein).", "Help with the tax return (tax adviser or tax-help association).", "مساعدة في التصريح الضريبي (مستشار ضريبي أو جمعية مساعدة ضريبية)."], "Nebenkosten": ["Betriebskosten der Wohnung (Heizung, Wasser, Müll …); oft eine Nachzahlung einmal im Jahr.", "Running costs of the flat (heating, water, rubbish …); often a back-payment once a year.", "تكاليف تشغيل السكن (تدفئة، ماء، قمامة …)؛ غالبًا دفعة تسوية مرة في السنة."], "Müllgebühren": ["Gebühren der Stadt für die Müllabfuhr.", "City charges for rubbish collection.", "رسوم البلدية لجمع القمامة."], "Kfz-Steuer": ["Jährliche Steuer für das Auto.", "Yearly tax for the car.", "ضريبة السيارة السنوية."], "GEZ": ["Rundfunkbeitrag (früher GEZ): ein fester Betrag pro Wohnung, meist vierteljährlich bezahlt – Pflicht für jede Wohnung.", "Broadcasting fee (formerly GEZ): a fixed amount per household, usually paid quarterly – required for every home.", "رسوم البث (GEZ سابقًا): مبلغ ثابت لكل سكن، تُدفع غالبًا كل 3 أشهر – إلزامية لكل بيت."], "Rundfunkbeitrag": ["Rundfunkbeitrag (früher GEZ): ein fester Betrag pro Wohnung, meist vierteljährlich bezahlt – Pflicht für jede Wohnung.", "Broadcasting fee (formerly GEZ): a fixed amount per household, usually paid quarterly – required for every home.", "رسوم البث (GEZ سابقًا): مبلغ ثابت لكل سكن، تُدفع غالبًا كل 3 أشهر – إلزامية لكل بيت."], "Deutschlandticket": ["Monatsticket für Bus und Regionalbahn in ganz Deutschland (Abo).", "Monthly ticket for buses and regional trains all over Germany (subscription).", "تذكرة شهرية للباصات والقطارات الإقليمية في كل ألمانيا (اشتراك)."], "VRR": ["Verkehrsverbund Rhein-Ruhr: Tickets für Bus und Bahn im Ruhrgebiet und am Niederrhein.", "Rhine-Ruhr transport association: bus and train tickets in the Ruhr area.", "شبكة مواصلات الراين-الرور: تذاكر الباص والقطار في منطقة الرور."], "TÜV": ["Hauptuntersuchung des Autos (alle 2 Jahre), auch bei DEKRA.", "Vehicle safety inspection (every 2 years), also at DEKRA.", "الفحص الدوري للسيارة (كل سنتين)، أيضًا عند DEKRA."], "ADAC": ["Automobilclub: Pannenhilfe und Versicherungen, Mitgliedsbeitrag pro Jahr.", "Automobile club: breakdown help and insurance, yearly membership fee.", "نادي السيارات: مساعدة الأعطال والتأمين، باشتراك سنوي."], "Kiosk": ["Kiosk/Büdchen: Getränke, Snacks, Zeitungen – typisch fürs Ruhrgebiet.", "Corner shop (Büdchen): drinks, snacks, newspapers – typical in the Ruhr area.", "كشك (Büdchen): مشروبات وسناكات وجرائد – شائع في منطقة الرور."], "Pfand": ["Pfand zurück für Flaschen und Dosen (Leergut).", "Deposit returned for bottles and cans.", "استرجاع عربون العبوات والزجاجات (Pfand)."], "Spende": ["Spende, Zakat oder Sadaqa.", "Donation, zakat or sadaqa.", "تبرع أو زكاة أو صدقة."], "Verein": ["Mitgliedsbeitrag für einen Verein, z. B. Sportverein.", "Membership fee for a club, e.g. a sports club.", "اشتراك في نادٍ أو جمعية، مثل النادي الرياضي."], "Physiotherapie": ["Krankengymnastik; meist 10 € pro Rezept plus 10 % Zuzahlung.", "Physiotherapy; usually €10 per prescription plus 10 % co-payment.", "العلاج الفيزيائي؛ غالبًا 10 € للوصفة إضافة إلى 10 % مساهمة."], "Medikamente": ["Zuzahlung in der Apotheke: 5–10 € pro Medikament auf Rezept.", "Co-payment at the pharmacy: €5–10 per prescribed medicine.", "المساهمة في الصيدلية: 5–10 € لكل دواء بوصفة."], "Hebamme": ["Hebamme vor und nach der Geburt – meist von der Krankenkasse bezahlt.", "Midwife before and after birth – usually paid by health insurance.", "القابلة قبل الولادة وبعدها – غالبًا يدفعها التأمين الصحي."], "Gehalt": ["Lohn oder Gehalt von der Arbeit.", "Wages or salary from work.", "الراتب أو الأجر من العمل."], "Kindergeld": ["Von der Familienkasse, monatlich pro Kind – zu beantragen nach der Geburt.", "From the Familienkasse, monthly per child – apply after the birth.", "من صندوق العائلة (Familienkasse)، شهريًا لكل طفل – يُطلب بعد الولادة."], "Elterngeld": ["Geld vom Staat nach der Geburt, wenn ein Elternteil weniger arbeitet – meist 65–67 % des Nettoeinkommens.", "State money after a birth while a parent works less – usually 65–67 % of net income.", "مال من الدولة بعد الولادة عند تقليل العمل – غالبًا 65–67 % من صافي الدخل."], "Kinderzuschlag": ["Zusatz zum Kindergeld für Familien mit kleinem Einkommen (Familienkasse).", "Extra on top of child benefit for low-income families (Familienkasse).", "إضافة إلى Kindergeld للعائلات ذات الدخل المحدود."], "Wohngeld": ["Zuschuss zur Miete von der Stadt bei kleinem Einkommen.", "Housing benefit from the city for low incomes.", "دعم الإيجار من البلدية لأصحاب الدخل المحدود."], "Bürgergeld": ["Grundsicherung vom Jobcenter.", "Basic income support from the Jobcenter.", "المساعدة الأساسية من الجوب سنتر."], "BAföG": ["Förderung für Studium oder Ausbildung.", "State support for studies or training.", "دعم الدولة للدراسة أو التدريب المهني."], "Minijob": ["Nebenjob mit kleinem Verdienst bis zur Minijob-Grenze, meist ohne Steuern.", "Side job with small earnings up to the minijob limit, usually without tax.", "عمل جانبي بدخل صغير حتى حد الميني جوب، غالبًا بدون ضريبة."], "Steuererstattung": ["Geld vom Finanzamt nach der Steuererklärung.", "Money back from the tax office after the tax return.", "مال مسترد من مكتب الضرائب بعد التصريح الضريبي."], "Sperrkonto": ["Monatliche Auszahlung vom Sperrkonto (z. B. Fintiba, Expatrio).", "Monthly payout from a blocked account (e.g. Fintiba, Expatrio).", "الدفعة الشهرية من الحساب المجمد (مثل Fintiba وExpatrio)."], "Arbeitslosengeld": ["Geld von der Agentur für Arbeit nach Jobverlust.", "Unemployment benefit from the employment agency.", "إعانة البطالة من وكالة العمل."], "Check24": ["Vergleichsportal für Versicherungen, Strom, Handy und Kredite.", "Comparison site for insurance, energy, mobile and loans.", "موقع مقارنة للتأمين والكهرباء والهاتف والقروض."], "Care Concept": ["Krankenversicherung für Studierende, Gäste und Sprachschüler.", "Health insurance for students, visitors and language learners.", "تأمين صحي للطلاب والزوار وطلاب اللغة."]};
    // Entries: [name, group (alternatives split by |, the first one the household has wins), website for the logo, other words people type].
    const merchantMatch = (q, have, type = 'expenses') => {
      const n = q.trim().toLowerCase();
      if (!n) return [];
      const known = new Set(have.map(x => x.toLowerCase()));
      const words = (e) => [e[0], ...(e[3] || [])].map(w => w.toLowerCase());
      const starts = (e) => words(e).some(w => w.startsWith(n)) ? 1 : 0;
      return MERCHANTS.filter(e => (type === 'incomes') === (e[1] === 'income') && !known.has(e[0].toLowerCase()) && words(e).some(w => w.includes(n)))
        .sort((a, b) => starts(b) - starts(a) || a[0].localeCompare(b[0]));
    };
    const resolveGroup = (groups, gid) => (gid || '').split('|').map(id => groups.find(g => g.id === id)
      || (id === 'clothing' ? groups.find(g => g.kind !== 'fixed' && CLOTHES_RE.test(g.name || '')) : null)).find(Boolean)
      || groups.find(g => g.kind === 'variable') || groups[0];
    // Every shop in the directory that has a website: its name or an alias as a whole word gives its logo
    // (falls back to its initials when the logo can't load). Longest names first, so "Rewe City" beats "Rewe".
    const MERCHANT_LOGOS = (() => {
            const list = [];
      MERCHANTS.forEach(e => { if (!e[2]) return; [e[0], ...(e[3] || [])].forEach(w => { if (w.length >= 3) list.push([w, e]); }); });
      list.sort((a, b) => b[0].length - a[0].length);
      // A plain whole-word search instead of one Unicode regex per shop: phones compile those on first use,
      // which froze the first screen with icons for about a second. Same rule: the name, not inside a longer word.
      const WORDCH = /[\p{L}\p{N}]/u;
      const wordAt = (low, w) => {
        for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + 1)) {
          if ((i === 0 || !WORDCH.test(low[i - 1])) && (i + w.length >= low.length || !WORDCH.test(low[i + w.length]))) return i;
        }
        return -1;
      };
      return list.map(([w, e]) => {
        const lw = w.toLowerCase();
        return [{
          test: (n) => wordAt(String(n).toLowerCase(), lw) >= 0,
          // For shortAccountName: the text without this shop's name.
          strip: (n) => { const i = wordAt(String(n).toLowerCase(), lw); return i < 0 ? n : n.slice(0, i) + ' ' + n.slice(i + lw.length); }
        }, e];
      });
    })();
    // Icon lookups run a few hundred regexes; the same names come back on every render, so remember answers.
    const memoText = (fn) => {
      const cache = new Map();
      return (n) => {
        const k = String(n ?? '');
        if (cache.has(k)) return cache.get(k);
        if (cache.size > 3000) cache.clear();
        const v = fn(k);
        cache.set(k, v);
        return v;
      };
    };
    const merchantLogoFor = memoText((n) => {
      const hit = MERCHANT_LOGOS.find(([re]) => re.test(n));
      if (!hit) return null;
      const e = hit[1];
      const text = e[0].replace(/^(bäckerei|die|der|das)\s+/i, '').split(/[\s-]+/).filter(x => /\p{L}|\p{N}/u.test(x)).map(x => x.match(/[\p{L}\p{N}]/u)[0]).join('').slice(0, 2).toUpperCase();
      return { kind: 'brand', text, bg: '#334155', fg: '#FFFFFF', logo: 'web:' + e[2] };
    });
    // Logos to choose from for a search text (brand badges first, then directory shops with a website).
    const logoOptions = (q) => {
      const n = String(q || '').trim();
      if (n.length < 2) return [];
      const out = [], seen = new Set();
      const add = (label, spec) => { const k = spec.logo || spec.text + spec.bg; if (!seen.has(k)) { seen.add(k); out.push({ label, spec }); } };
      BRANDS.forEach(b => { const mt = n.match(b[0]); if (mt) add(mt[0].trim().replace(/^\w/, c => c.toUpperCase()) || b[1], { kind: 'brand', text: b[1], bg: b[2], fg: b[3], ...(b[4] ? { logo: b[4] } : {}) }); });
      const low = n.toLowerCase();
      const hit = MERCHANT_LOGOS.find(([re]) => re.test(n));
      if (hit) add(hit[1][0], merchantLogoFor(hit[1][0]));
      MERCHANTS.filter(e => e[2] && [e[0], ...(e[3] || [])].some(w => w.toLowerCase().includes(low) || low.includes(w.toLowerCase()) && w.length >= 3))
        .slice(0, 16).forEach(e => { const sp = merchantLogoFor(e[0]); if (sp) add(e[0], sp); });
      const dom = n.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
      if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(dom)) add(dom, { kind: 'brand', text: dom[0].toUpperCase(), bg: '#334155', fg: '#FFFFFF', logo: 'web:' + dom });
      return out.slice(0, 12);
    };
    const autoIcon = memoText((name) => {
      const n = String(name || '');
      const b = BRANDS.find(([re]) => re.test(n));
      if (b) return { kind: 'brand', text: b[1], bg: b[2], fg: b[3], ...(b[4] ? { logo: b[4] } : {}) };
      const m = merchantLogoFor(n);
      if (m) return m;
      const k = KEYWORD_ICONS.find(([re]) => re.test(n));
      return k ? { kind: 'symbol', icon: k[1] } : null;
    });
    // Next to a bank logo the bank's name is redundant: "Revolut Joint" -> "Joint". Unchanged when nothing else is left.
    const shortAccountName = memoText((name) => {
      const n = String(name || '');
      // Same lookup order as autoIcon, so the name is shortened exactly when a logo stands next to it.
      const b = BRANDS.find(([re]) => re.test(n)) || MERCHANT_LOGOS.find(([re]) => re.test(n));
      if (!b) return n;
      const rest = (b[0].strip ? b[0].strip(n) : n.replace(b[0], ' ')).replace(/\s+/g, ' ').trim();
      return rest ? rest[0].toUpperCase() + rest.slice(1) : n;
    });
    const HEX = /^#[0-9a-fA-F]{6}$/;
    const validIcon = (x) => {
      if (!x || typeof x !== 'object') return null;
      if (x.kind === 'symbol' && ICON_CHOICES.includes(x.icon)) return { kind: 'symbol', icon: x.icon };
      if (x.kind === 'brand' && typeof x.text === 'string' && x.text.length <= 3 && HEX.test(x.bg) && HEX.test(x.fg)) {
        const logo = typeof x.logo === 'string' && /^(si:[a-z0-9]{1,40}|web:[a-z0-9.-]{1,80}\.[a-z]{2,})$/.test(x.logo) ? x.logo : null;
        return { kind: 'brand', text: x.text, bg: x.bg, fg: x.fg, ...(logo ? { logo } : {}) };
      }
      return null;
    };

    const SIMPLE_ICONS = 'https://cdn.jsdelivr.net/npm/simple-icons@16.36.0/icons/';
    const siteIcon = (domain) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
    const brokenLogos = new Set();

