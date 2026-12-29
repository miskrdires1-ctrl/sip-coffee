import { PrismaClient, PackagePricing } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

type ItemOpts = { featured?: boolean; popular?: boolean; sizes?: boolean; addons?: boolean; prep?: number };
type Item = [slug: string, name: string, nameAm: string, price: number, desc: string, descAm: string, opts?: ItemOpts];
type Cat = { slug: string; name: string; nameAm: string; desc: string; descAm: string; items: Item[] };

const catalog: Cat[] = [
  {
    slug: "traditional-food",
    name: "Traditional Food",
    nameAm: "የሀገር ቤት ምግቦች",
    desc: "Classic Ethiopian favourites cooked to order — injera, firfir, tibs and slow-simmered wots.",
    descAm: "በእጅ የሚዘጋጁ ባህላዊ የኢትዮጵያ ምግቦች — እንጀራ፣ ፍርፍር፣ ጥብስ እና ቀስ ብሎ የበሰሉ ወጦች።",
    items: [
      ["dirkosh-firfir", "Dirkosh Firfir", "ድርቆሽ ፍርፍር", 217, "Shredded spiced injera tossed in berbere sauce with spiced butter.", "በበርበሬ እና ቅቤ የተቀላቀለ ድርቆሽ ፍርፍር።"],
      ["injera-firfir", "Injera Firfir", "እንጀራ ፍርፍር", 282, "Soft injera pieces simmered in a rich, spicy berbere sauce.", "በበርበሬ መረቅ ውስጥ የተቀቀለ የእንጀራ ፍርፍር።", { popular: true }],
      ["fasting-special-full", "Fasting Special Full", "የጾም ልዩ ሙሉ", 403, "A full fasting platter of shiro, misir, vegetable alicha and salads with injera.", "ሽሮ፣ ምስር፣ የአትክልት አልጫ እና ሰላጣ ከእንጀራ ጋር የሚቀርብ ሙሉ የጾም ምግብ።"],
      ["firfir-with-kibe", "Firfir with Kibe", "ቅቤ ፍርፍር", 293, "Injera firfir finished with aromatic clarified spiced butter.", "በሽቶ የተሞላ ቅቤ የተጨመረበት የእንጀራ ፍርፍር።"],
      ["full-agelgel", "Full Agelgel", "ሙሉ አገልግል", 800, "The complete house platter — tibs, wot, vegetables and salad with plenty of injera.", "ጥብስ፣ ወጥ፣ አትክልትና ሰላጣ ከብዙ እንጀራ ጋር የሚቀርብ ሙሉ የቤቱ ምግብ።", { featured: true }],
      ["half-agelgel", "Half Agelgel", "ግማሽ አገልግል", 417, "A half portion of our house platter — perfect for one hungry guest.", "ለአንድ ሰው ተስማሚ የሆነ ግማሽ የቤቱ ምግብ።"],
      ["kuanta-firfir", "Kuanta Firfir", "ቁንጣ ፍርፍር", 552, "Traditional firfir tossed with strips of dried seasoned beef (kuanta).", "በተዘጋጀ ቁንጣ ስጋ የተቀላቀለ ባህላዊ ፍርፍር።"],
      ["kinche", "Kinche", "ቅንጬ", 399, "Cracked wheat porridge simmered with spiced butter and served with ayib.", "በቅቤ የተቀቀለ የስንዴ ቅንጬ ከአይብ ጋር።"],
      ["normal-chechebsa", "Normal Chechebsa", "መደበኛ ጨጨብሳ", 399, "Pan-baked flatbread pieces tossed in spiced butter and berbere.", "በቅቤና በበርበሬ የተቀላቀለ ጨጨብሳ።"],
      ["normal-shiro", "Normal Shiro", "መደበኛ ሽሮ", 305, "Smooth, slow-cooked chickpea shiro with onions and garlic.", "በሽንኩርትና ነጭ ሽንኩርት ቀስ ብሎ የበሰለ ሽሮ።", { popular: true }],
      ["special-firfir", "Special Firfir", "ልዩ ፍርፍር", 425, "Injera firfir topped with spiced butter, ayib and a side of tibs sauce.", "በቅቤ፣ በአይብ እና በጥብስ መረቅ የተጌጠ ልዩ ፍርፍር።"],
      ["special-tibs-firfir", "Special Tibs Firfir", "ልዩ ጥብስ ፍርፍር", 561, "Tender sautéed beef tibs folded into spicy injera firfir.", "በቅመም የተጠበሰ ለስላሳ ጥብስ ከፍርፍር ጋር።", { featured: true }],
      ["special-kinche", "Special Kinche", "ልዩ ቅንጬ", 460, "Kinche enriched with spiced butter, milk and a topping of tibs.", "በቅቤ፣ በወተትና በጥብስ የተበለጸ ልዩ ቅንጬ።"],
      ["special-shiro", "Special Shiro", "ልዩ ሽሮ", 322, "Our shiro loaded with berbere, kibe and extra onions.", "በተጨማሪ በርበሬ፣ ቅቤና ሽንኩርት የተሰራ ልዩ ሽሮ።"],
      ["tibs-firfir", "Tibs Firfir", "ጥብስ ፍርፍር", 468, "Spicy beef tibs served over injera firfir.", "በእንጀራ ፍርፍር ላይ የሚቀርብ ቅመም ጥብስ።"],
      ["tibs", "Tibs", "ጥብስ", 530, "Sautéed beef cubes with onions, green pepper and rosemary.", "በሽንኩርት፣ በአረንጓዴ ቃሪያና በሮዝመሪ የተጠበሰ ጥብስ።", { popular: true }],
    ],
  },
  {
    slug: "breakfast",
    name: "Breakfast",
    nameAm: "ቁርስ",
    desc: "Slow mornings start here — eggs any way, fetira, ful, pancakes and fresh-baked treats.",
    descAm: "ጥሩ ቀን የሚጀምረው ከዚህ — እንቁላል፣ ፈቲራ፣ ፉል፣ ፓንኬክ እና ትኩስ የተጋገሩ ምግቦች።",
    items: [
      ["egg-sandwich", "Egg Sandwich", "የእንቁላል ሳንድዊች", 396, "Fluffy omelette folded into toasted bread with fresh salad.", "በተጠበሰ ዳቦ ውስጥ የተጣጠፈ እንቁላል ከትኩስ ሰላጣ ጋር።", { addons: true }],
      ["egg-with-meat", "Egg With Meat", "እንቁላል ከስጋ ጋር", 469, "Pan-fried eggs with seasoned minced beef and onions.", "በቅመም የተበሰለ ስጋና ሽንኩርት ከተጠበሰ እንቁላል ጋር።", { addons: true }],
      ["fetira-with-honey", "Fetira With Honey", "ፈቲራ በማር", 291, "Crisp, layered fetira drizzled with pure honey.", "በንጹህ ማር የተከተፈ ጥሩ ጣዕም ፈቲራ።", { addons: true }],
      ["french-toast", "French Toast", "ፍሬንች ቶስት", 321, "Golden pan-fried bread served with honey and fruit.", "በማርና በፍራፍሬ የሚቀርብ ወርቃማ ፍሬንች ቶስት።"],
      ["normal-ful", "Normal Ful", "መደበኛ ፉል", 435, "Slow-cooked fava beans with onions, tomato and a warm bread roll.", "በሽንኩርትና ቲማቲም የተቀመመ ፉል ከትኩስ ዳቦ ጋር።", { popular: true }],
      ["omelet", "Omelet", "ኦሜሌት", 321, "Two-egg omelette with onions, tomato and green pepper.", "በሽንኩርት፣ ቲማቲምና ቃሪያ የተሰራ ኦሜሌት።", { addons: true }],
      ["omelet-with-cheese", "Omelet With Cheese", "ኦሜሌት በቺዝ", 383, "Fluffy omelette folded with melted cheese.", "በቀለጠ ቺዝ የተጣጠፈ ለስላሳ ኦሜሌት።", { addons: true }],
      ["sip-fetira", "Sip Fetira", "ሲፕ ፈቲራ", 416, "Our signature fetira — layered, golden and served with egg and honey.", "የቤቱ ልዩ ፈቲራ — ከእንቁላልና ማር ጋር።", { featured: true }],
      ["sip-toast", "Sip Toast", "ሲፕ ቶስት", 295, "Thick-cut toast with spiced butter and honey.", "በቅቤና በማር የቀረበ ወፍራም ቶስት።"],
      ["scrambled-egg", "Scrambled Egg", "የተቀላቀለ እንቁላል", 321, "Soft scrambled eggs with onions, tomato and green pepper.", "በሽንኩርት፣ ቲማቲምና ቃሪያ የተቀላቀለ እንቁላል።", { addons: true }],
      ["special-omelet-sandwich", "Special Omelet Sandwich", "ልዩ ኦሜሌት ሳንድዊች", 390, "Omelette sandwich loaded with cheese, vegetables and a side of fries.", "በቺዝና በአትክልት የተሞላ ኦሜሌት ሳንድዊች ከፍራይስ ጋር።", { addons: true }],
      ["special-chechebsa", "Special Chechebsa", "ልዩ ጨጨብሳ", 431, "Chechebsa topped with ayib, spiced butter and a drizzle of honey.", "በአይብ፣ በቅቤና በማር የተጌጠ ልዩ ጨጨብሳ።", { addons: true }],
      ["special-fetira", "Special Fetira", "ልዩ ፈቲራ", 439, "Fetira with egg, spiced butter and honey — our most indulgent breakfast.", "በእንቁላል፣ በቅቤና በማር የተዘጋጀ ልዩ ፈቲራ።", { addons: true }],
      ["special-ful", "Special Ful", "ልዩ ፉል", 452, "Ful with egg, spiced butter, cheese and fresh bread.", "በእንቁላል፣ በቅቤና በቺዝ የተበለጸ ፉል ከትኩስ ዳቦ ጋር።", { addons: true }],
      ["special-omelet", "Special Omelet", "ልዩ ኦሜሌት", 425, "Omelette with cheese, peppers, tomato and a side of toast.", "በቺዝ፣ በቃሪያና በቲማቲም የተሰራ ልዩ ኦሜሌት ከቶስት ጋር።", { addons: true }],
      ["oats-soup", "Oats Soup", "የአጃ ሾርባ", 281, "Warm, creamy oat porridge with honey and banana.", "በማርና በሙዝ የሚቀርብ ሞቅ ያለ የአጃ ሾርባ።"],
      ["special-pancake", "Special Pancake", "ልዩ ፓንኬክ", 464, "Stack of fluffy pancakes with honey, fruit and spiced butter.", "በማር፣ በፍራፍሬና በቅቤ የሚቀርብ ፓንኬክ።", { addons: true }],
      ["special-waffle", "Special Waffle", "ልዩ ዋፍል", 465, "Crisp waffle with honey, cream and seasonal fruit.", "በማር፣ በክሬምና በፍራፍሬ የሚቀርብ ዋፍል።", { addons: true }],
    ],
  },
  {
    slug: "fast-food",
    name: "Fast Food",
    nameAm: "ፈጣን ምግቦች",
    desc: "Quick and satisfying — grilled chicken, rice bowls and golden fries made fresh.",
    descAm: "ፈጣንና አጥጋቢ — የተጠበሰ ዶሮ፣ የሩዝ ምግቦችና ትኩስ ፍራይስ።",
    items: [
      ["chicken-shawarma", "Chicken Shawarma", "የዶሮ ሻዋርማ", 829, "Marinated chicken, garlic sauce and pickles in warm flatbread.", "በቅመም የተበሰለ ዶሮ፣ ነጭ ሽንኩርት ሶስና ከየተለያዩ ጣዕሞች ጋር።", { featured: true, addons: true }],
      ["grilled-chicken", "Grilled Chicken", "የተጠበሰ ዶሮ", 908, "Half chicken flame-grilled with herbs, served with fries and salad.", "በቅመም የተጠበሰ ግማሽ ዶሮ ከፍራይስና ሰላጣ ጋር።", { popular: true }],
      ["rice-with-beef", "Rice with Beef", "ሩዝ በስጋ", 425, "Steamed rice topped with sautéed beef and vegetables.", "በተጠበሰ ስጋና አትክልት የሚቀርብ ሩዝ።"],
      ["rice-with-tuna", "Rice with Tuna", "ሩዝ በቱና", 434, "Steamed rice with flaked tuna, sweetcorn and peppers.", "በቱና፣ በበቆሎና በቃሪያ የሚቀርብ ሩዝ።"],
      ["rice-with-vegetable", "Rice with Vegetable", "ሩዝ በአትክልት", 347, "Steamed rice with a colourful medley of sautéed vegetables.", "በተለያዩ የተጠበሱ አትክልቶች የሚቀርብ ሩዝ።"],
      ["rice-with-tomato", "Rice with Tomato", "ሩዝ በቲማቲም", 222, "Comforting tomato rice cooked with onions and herbs.", "በሽንኩርትና በቅመም የተቀቀለ የቲማቲም ሩዝ።"],
      ["french-fries", "French Fries", "ፈረንሳይ ፍራይስ", 279, "Golden, crispy hand-cut fries with house seasoning.", "በቤቱ ቅመም የተሰራ ወርቃማ ፍራይስ።", { addons: true }],
      ["sip-fries", "Sip Fries", "ሲፕ ፍራይስ", 309, "Loaded fries with melted cheese, chili and herbs.", "በቀለጠ ቺዝ፣ በቃሪያና በቅመም የተሞላ ፍራይስ።", { addons: true }],
    ],
  },
  {
    slug: "burger-sandwich",
    name: "Burger & Sandwich",
    nameAm: "በርገርና ሳንድዊች",
    desc: "Stacked burgers and generous sandwiches on toasted bread.",
    descAm: "በተጠበሰ ዳቦ የሚቀርቡ ምርጥ በርገሮችና ሳንድዊቾች።",
    items: [
      ["beef-burger", "Beef Burger", "ቢፍ በርገር", 539, "Grilled beef patty, lettuce, tomato and house sauce.", "የተጠበሰ የበሬ ስጋ፣ ሰላጣ፣ ቲማቲምና የቤቱ ሶስ።", { popular: true, addons: true }],
      ["cheese-burger", "Cheese Burger", "ቺዝ በርገር", 643, "Beef patty topped with melted cheddar and caramelised onions.", "በቀለጠ ቺዝና በተጠበሰ ሽንኩርት የተጌጠ ቺዝ በርገር።", { featured: true, addons: true }],
      ["cheese-sandwich", "Cheese Sandwich", "ቺዝ ሳንድዊች", 500, "Triple cheese melted on toasted sandwich bread.", "በተጠበሰ ዳቦ ላይ የቀለጠ ቺዝ።", { addons: true }],
      ["club-sandwich", "Club Sandwich", "ክለብ ሳንድዊች", 779, "Triple-decker chicken, egg, cheese and salad sandwich.", "በዶሮ፣ በእንቁላል፣ በቺዝና በሰላጣ የተሞላ ባለ ሶስት ፎቅ ሳንድዊች።", { featured: true, addons: true }],
      ["grilled-chicken-sandwich", "Grilled Chicken Sandwich", "የተጠበሰ ዶሮ ሳንድዊች", 740, "Flame-grilled chicken breast with lettuce and garlic mayo.", "በተጠበሰ የዶሮ ስጋ፣ በሰላጣና በነጭ ሽንኩርት ሶስ የተሰራ ሳንድዊች።", { addons: true }],
      ["half-club", "Half Club", "ግማሽ ክለብ", 374, "A lighter half portion of our club sandwich.", "የክለብ ሳንድዊች ቀላል ግማሽ ክፍል።", { addons: true }],
      ["special-burger", "Special Burger", "ልዩ በርገር", 843, "Double beef patty, cheese, bacon-style beef, egg and crispy onions.", "ድርብ ቢፍ፣ ቺዝ፣ እንቁላልና ሽንኩርት ያለው ልዩ በርገር።", { addons: true }],
      ["vegetable-with-tuna-sandwich", "Vegetable With Tuna Sandwich", "የአትክልትና ቱና ሳንድዊች", 304, "Crunchy vegetables and tuna with light mayo.", "ትኩስ አትክልትና ቱና በማዮኔዝ።", { addons: true }],
      ["vegetable-sandwich", "Vegetable Sandwich", "የአትክልት ሳንድዊች", 290, "Fresh lettuce, tomato, cucumber and avocado on wholemeal bread.", "በትኩስ አትክልቶችና አቮካዶ የተሰራ ሳንድዊች።", { addons: true }],
      ["tuna-sandwich", "Tuna Sandwich", "ቱና ሳንድዊች", 474, "House tuna mix with pickles and crisp lettuce.", "በቤቱ የተዘጋጀ ቱና ከትኩስ ሰላጣ ጋር።", { addons: true }],
    ],
  },
  {
    slug: "pizza",
    name: "Pizza",
    nameAm: "ፒዛ",
    desc: "Hand-stretched dough, rich tomato sauce and generous toppings, baked to order.",
    descAm: "በእጅ የተዘረጋ ዳቦ፣ በቲማቲም ሶስና በተትረፈረፈ ጣዕም የሚጋገር ፒዛ።",
    items: [
      ["beef-pizza", "Beef Pizza", "ቢፍ ፒዛ", 570, "Seasoned beef, mozzarella, peppers and onions.", "በቅመም የተበሰለ ስጋ፣ ሞዛሬላ፣ ቃሪያና ሽንኩርት።"],
      ["calazon-pizza", "Calazon Pizza", "ካላዞን ፒዛ", 868, "Folded pizza pocket stuffed with beef, cheese and vegetables.", "በስጋ፣ በቺዝና በአትክልት የተሞላ የተጣጠፈ ፒዛ።"],
      ["chicken-pizza", "Chicken Pizza", "ቺክከን ፒዛ", 826, "Grilled chicken, mozzarella, sweetcorn and peppers.", "የተጠበሰ ዶሮ፣ ሞዛሬላ፣ በቆሎና ቃሪያ።", { popular: true }],
      ["choose-me-pizza", "Choose Me Pizza", "ቾዝ ሚ ፒዛ", 352, "A simple, satisfying cheese and tomato pizza.", "ቀላልና ጣፋጭ የቺዝና ቲማቲም ፒዛ።"],
      ["margherita-pizza", "Margherita Pizza", "ማርጌሪታ ፒዛ", 783, "Classic margherita with fresh basil and mozzarella.", "በትኩስ ባዚልና ሞዛሬላ የተሰራ ክላሲክ ማርጌሪታ።", { featured: true }],
      ["sip-pizza", "Sip Pizza", "ሲፕ ፒዛ", 851, "Our house special — beef, chicken, vegetables and extra cheese.", "የቤቱ ልዩ ፒዛ — ስጋ፣ ዶሮ፣ አትክልትና ተጨማሪ ቺዝ።", { featured: true }],
      ["special-pizza-large", "Special Pizza Large", "ልዩ ትልቅ ፒዛ", 957, "A large sharing pizza with four toppings of your choice.", "አራት የምትመርጣቸው ጣዕሞች ያሉት ትልቅ የመጋራት ፒዛ።"],
      ["tuna-pizza", "Tuna Pizza", "ቱና ፒዛ", 652, "Tuna, onions, olives and mozzarella.", "ቱና፣ ሽንኩርት፣ ወይራና ሞዛሬላ።"],
      ["tuna-with-cheese-pizza", "Tuna with Cheese Pizza", "ቱና ከቺዝ ጋር ፒዛ", 782, "Tuna topped with a double layer of melted cheese.", "በድርብ ቺዝ የተሸፈነ ቱና ፒዛ።"],
      ["tuna-with-vegetable", "Tuna with Vegetable", "ቱና ከአትክልት ጋር", 587, "Tuna with a garden mix of peppers, olives and tomato.", "ቱና ከቃሪያ፣ ወይራና ቲማቲም ጋር።"],
      ["vegetable-pizza", "Vegetable Pizza", "የአትክልት ፒዛ", 590, "Seasonal vegetables, tomato sauce and herbs.", "የወቅቱ አትክልቶች፣ የቲማቲም ሶስና ቅመማ ቅመም።"],
      ["vegetable-with-cheese-pizza", "Vegetable with Cheese Pizza", "የአትክልትና ቺዝ ፒዛ", 679, "Garden vegetables with an extra layer of mozzarella.", "የአትክልት ፒዛ ከተጨማሪ ሞዛሬላ ጋር።"],
    ],
  },
  {
    slug: "wraps",
    name: "Wraps",
    nameAm: "ራፖች",
    desc: "Soft tortillas rolled around fresh fillings — easy to eat anywhere.",
    descAm: "በለስላሳ ቶርቲላ የተጠቀለሉ ትኩስ ምግቦች — በማንኛውም ቦታ ለመብላት ቀላል።",
    items: [
      ["beef-wrap", "Beef Wrap", "ቢፍ ራፕ", 539, "Sautéed beef, peppers and cheese rolled in a warm tortilla.", "የተጠበሰ ስጋ፣ ቃሪያና ቺዝ በቶርቲላ ውስጥ።", { addons: true }],
      ["chicken-wrap", "Chicken Wrap", "ቺክከን ራፕ", 605, "Grilled chicken, lettuce and creamy garlic sauce.", "የተጠበሰ ዶሮ፣ ሰላጣና ነጭ ሽንኩርት ሶስ።", { popular: true, addons: true }],
      ["vegetable-wrap", "Vegetable Wrap", "የአትክልት ራፕ", 481, "Roasted vegetables, lettuce and hummus in a soft wrap.", "በተጠበሱ አትክልቶችና ሁሙስ የተሰራ ራፕ።", { addons: true }],
      ["cheese-wrap", "Cheese Wrap", "ቺዝ ራፕ", 505, "Melted cheese, tomato and herbs in a toasted wrap.", "በቀለጠ ቺዝ፣ ቲማቲምና ቅመም የተሰራ ራፕ።", { addons: true }],
      ["tuna-cheese-wrap", "Tuna & Cheese Wrap", "ቱናና ቺዝ ራፕ", 495, "Tuna, melted cheese and crisp salad in a soft tortilla.", "ቱና፣ ቀለጠ ቺዝና ሰላጣ በቶርቲላ ውስጥ።", { addons: true }],
    ],
  },
  {
    slug: "pasta",
    name: "Pasta",
    nameAm: "ፓስታ",
    desc: "Al dente spaghetti tossed with rich, freshly made sauces.",
    descAm: "በትኩስ ሶስ የተቀላቀለ ስፓጌቲ።",
    items: [
      ["spaghetti", "Spaghetti", "ስፓጌቲ", 277, "Spaghetti in a rich tomato and herb sauce with parmesan.", "በቲማቲምና በቅመም ሶስ የተዘጋጀ ስፓጌቲ።", { popular: true, addons: true }],
      ["spaghetti-with-tuna", "Spaghetti with Tuna", "ስፓጌቲ በቱና", 324, "Spaghetti tossed with tuna, olive oil, garlic and chili flakes.", "በቱና፣ በወይራ ዘይት፣ በነጭ ሽንኩርትና በቃሪያ የተሰራ ስፓጌቲ።", { addons: true }],
      ["spaghetti-with-vegetable", "Spaghetti with Vegetable", "ስፓጌቲ በአትክልት", 286, "Spaghetti with seasonal vegetables in a light tomato sauce.", "በቀላል የቲማቲም ሶስና በወቅቱ አትክልቶች የተሰራ ስፓጌቲ።", { addons: true }],
    ],
  },
  {
    slug: "salad",
    name: "Salad",
    nameAm: "ሰላጣ",
    desc: "Crisp greens and hearty bowls, freshly prepared to order.",
    descAm: "ትኩስ አትክልቶችና አጥጋቢ ሰላጣዎች በትዕዛዝ የሚዘጋጁ።",
    items: [
      ["chicken-salad", "Chicken Salad", "የዶሮ ሰላጣ", 414, "Grilled chicken over mixed greens with creamy dressing.", "የተጠበሰ ዶሮ በትኩስ አትክልት ላይ ከክሬም ሶስ ጋር።", { popular: true }],
      ["chicken-soup", "Chicken Soup", "የዶሮ ሾርባ", 304, "Clear chicken broth with vegetables and herbs.", "በአትክልትና በቅመም የተቀቀለ የዶሮ ሾርባ።"],
      ["sip-salad", "Sip Salad", "ሲፕ ሰላጣ", 542, "Our house salad — chicken, avocado, egg, cheese and crisp greens.", "የቤቱ ልዩ ሰላጣ — ዶሮ፣ አቮካዶ፣ እንቁላል፣ ቺዝና ትኩስ አትክልት።", { featured: true }],
      ["tuna-salad", "Tuna Salad", "የቱና ሰላጣ", 407, "Flaked tuna with lettuce, tomato, cucumber and olives.", "ቱና ከሰላጣ፣ ቲማቲም፣ ኪያርና ወይራ ጋር።"],
      ["vegetable-salad", "Vegetable Salad", "የአትክልት ሰላጣ", 287, "Garden vegetables with olive oil and lemon dressing.", "የአትክልት ሰላጣ በወይራ ዘይትና በሎሚ ሶስ።"],
    ],
  },
  {
    slug: "fresh-juice",
    name: "Fresh Juice",
    nameAm: "ትኩስ ጁስ",
    desc: "Fresh fruit pressed to order — no syrups, no shortcuts.",
    descAm: "በትዕዛዝ የሚጨመቅ ትኩስ ፍራፍሬ — ያለ ምንም ቅይጥ።",
    items: [
      ["apricot-orange", "Apricot Orange", "አፕሪኮት ኦሬንጅ", 221, "Apricot and orange blended into a golden, tangy juice.", "አፕሪኮትና ብርቱካን ተቀላቅለው የሚሰራ ጁስ።", { sizes: true }],
      ["avocado-berry", "Avocado Berry", "አቮካዶ ቤሪ", 251, "Creamy avocado with mixed berries.", "ክሬም አቮካዶ ከቤሪ ፍራፍሬ ጋር።", { sizes: true }],
      ["lemonade", "Lemonade", "ሎሚኔድ", 252, "Freshly squeezed lemon with a hint of mint.", "ትኩስ የሎሚ ጭማቂ ከንጥር ኤል ጋር።", { sizes: true }],
      ["mango-berry", "Mango Berry", "ማንጎ ቤሪ", 278, "Ripe mango blended with berries.", "የበሰለ ማንጎ ከቤሪ ጋር።", { popular: true, sizes: true }],
      ["orange-burst", "Orange Burst", "ኦሬንጅ በርስት", 239, "Pure orange juice with a squeeze of lime.", "ንጹህ የብርቱካን ጭማቂ ከሎሚ ጋር።", { sizes: true }],
      ["orange-juice", "Orange Juice", "የብርቱካን ጁስ", 273, "Freshly squeezed orange juice.", "ትኩስ የተጨመቀ የብርቱካን ጭማቂ።", { sizes: true }],
      ["passion-juice", "Passion Juice", "ፓሽን ጁስ", 187, "Tangy passion fruit juice with honey.", "የፓሽን ፍራፍሬ ጭማቂ ከማር ጋር።", { sizes: true }],
      ["relaxer", "Relaxer", "ሪላክሰር", 241, "A soothing blend of avocado, banana and honey.", "አቮካዶ፣ ሙዝና ማር ተቀላቅለው የሚሰራ ጁስ።", { sizes: true }],
      ["raised-shine", "Raised Shine", "ሬዝድ ሻይን", 247, "Carrot, orange and ginger energiser.", "ካሮት፣ ብርቱካንና ዝንጅብል ኃይል ሰጪ ጁስ።", { sizes: true }],
      ["strawberry-juice", "Strawberry Juice", "የእንጆሪ ጁስ", 249, "Sweet strawberry juice with a splash of lime.", "ጣፋጭ የእንጆሪ ጁስ ከሎሚ ጋር።", { sizes: true }],
      ["spinach-blend", "Spinach Blend", "ስፒናች ብሌንድ", 169, "Spinach, apple and pineapple green juice.", "ስፒናች፣ ፖምና አናናስ የተቀላቀሉበት አረንጓዴ ጁስ።", { sizes: true }],
      ["sip-juice-mix", "Sip Juice Mix", "ሲፕ ጁስ ሚክስ", 243, "Our signature mix of seasonal fruits.", "የወቅቱ ፍራፍሬዎች የተቀላቀሉበት የቤቱ ልዩ ጁስ።", { sizes: true }],
      ["watermelon-lemonade", "Watermelon Lemonade", "የሐብሐብ ሎሚኔድ", 207, "Juicy watermelon with fresh lemon.", "ጭማቂ ሐብሐብ ከትኩስ ሎሚ ጋር።", { sizes: true }],
      ["watermelon-juice", "Watermelon Juice", "የሐብሐብ ጁስ", 206, "Chilled, freshly pressed watermelon.", "ቀዝቃዛ ትኩስ የሐብሐብ ጭማቂ።", { sizes: true }],
    ],
  },
  {
    slug: "coffee",
    name: "Coffee",
    nameAm: "ቡና",
    desc: "Espresso, macchiato and slow-brewed classics — the heart of Sip Coffee.",
    descAm: "ኤስፕሬሶ፣ ማኪያቶና ቀስ ብሎ የሚፈላ ቡና — የሲፕ ኮፊ ልብ።",
    items: [
      ["americano", "Americano", "አሜሪካኖ", 78, "Espresso lengthened with hot water for a clean, bold cup.", "ኤስፕሬሶ ከሞቀ ውሃ ጋር የሚቀርብበት ንጹህ ቡና።"],
      ["cafe-latte", "Cafe Latte", "ካፌ ላቴ", 157, "Espresso with velvety steamed milk and a thin layer of foam.", "ኤስፕሬሶ ከለስላሳ የእንፋሎት ወተት ጋር።"],
      ["cappuccino", "Cappuccino", "ካፑቺኖ", 165, "Rich espresso topped with thick, creamy milk foam.", "በወፍራም አረፋ ወተት የተጌጠ ኤስፕሬሶ።", { featured: true, popular: true }],
      ["caramel-macchiato", "Caramel Macchiato", "ካራሜል ማኪያቶ", 181, "Macchiato with sweet caramel drizzle.", "በጣፋጭ ካራሜል የተጌጠ ማኪያቶ።"],
      ["caramel-mocha", "Caramel Mocha", "ካራሜል ሞካ", 163, "Espresso, chocolate and caramel with steamed milk.", "ኤስፕሬሶ፣ ቸኮሌትና ካራሜል ከወተት ጋር።"],
      ["coffee", "Coffee", "ቡና", 69, "Traditional black coffee brewed the Ethiopian way.", "በኢትዮጵያ መንገድ የተፈላ ባህላዊ ጥቁር ቡና።", { popular: true }],
      ["campana", "Campana", "ካምፓና", 93, "Light, sweet coffee with a soft milk finish.", "ቀላልና ጣፋጭ ቡና በለስላሳ ወተት።"],
      ["double-macchiato", "Double Macchiato", "ድርብ ማኪያቶ", 148, "Two shots of espresso marked with steamed milk.", "ድርብ ኤስፕሬሶ ከትንሽ ወተት ጋር።"],
      ["double-espresso", "Double Espresso", "ድርብ ኤስፕሬሶ", 104, "A concentrated double shot with rich crema.", "በወፍራም ክሬማ የተሸፈነ ድርብ ኤስፕሬሶ።"],
      ["double-fasting", "Double Fasting", "ድርብ የጾም", 164, "Double shot brewed without dairy — rich and smooth.", "ያለ ወተት የሚዘጋጅ ድርብ ቡና።"],
      ["double-latte", "Double Latte", "ድርብ ላቴ", 178, "Double espresso with plenty of steamed milk.", "ድርብ ኤስፕሬሶ ከብዙ የእንፋሎት ወተት ጋር።"],
      ["espresso", "Espresso", "ኤስፕሬሶ", 61, "Short, strong and aromatic — pure coffee.", "አጭር፣ ጠንካራና መዓዛ ያለው ንጹህ ቡና።"],
      ["fasting-cappuccino", "Fasting Cappuccino", "የጾም ካፑቺኖ", 161, "Dairy-free cappuccino with soy milk foam.", "ያለ ወተት በአኩሪ አተር ወተት የተሰራ ካፑቺኖ።"],
      ["fasting-caramel-macchiato", "Fasting Caramel Macchiato", "የጾም ካራሜል ማኪያቶ", 156, "Dairy-free macchiato with caramel.", "ያለ ወተት የሚሰራ የካራሜል ማኪያቶ።"],
      ["fasting-latte", "Fasting Latte", "የጾም ላቴ", 174, "Espresso with steamed soy milk.", "ኤስፕሬሶ ከአኩሪ አተር ወተት ጋር።"],
      ["fasting-macchiato", "Fasting Macchiato", "የጾም ማኪያቶ", 130, "Classic macchiato without dairy.", "ያለ ወተት የሚሰራ ክላሲክ ማኪያቶ።"],
      ["fasting-nirvana", "Fasting Nirvana", "የጾም ኒርቫና", 104, "Our smooth house blend, dairy-free.", "ያለ ወተት የሚቀርብ ለስላሳ የቤቱ ቅይጥ ቡና።"],
      ["fasting-nirvana-with-honey", "Fasting Nirvana with Honey", "የጾም ኒርቫና በማር", 143, "Dairy-free house blend sweetened with honey.", "በማር የተጣፈጠ ያለ ወተት የቤቱ ቅይጥ።"],
      ["fasting-sip", "Fasting Sip", "የጾም ሲፕ", 170, "The signature Sip recipe made dairy-free.", "ያለ ወተት የተዘጋጀ የቤቱ ልዩ ሲፕ ቡና።"],
      ["flat-white", "Flat White", "ፍላት ዋይት", 173, "Double ristretto with silky micro-foam milk.", "ድርብ ሪስትሬቶ ከሐር አረፋ ወተት ጋር።"],
      ["french-coffee", "French Coffee", "ፈረንሳይ ቡና", 117, "Strong brewed coffee with a French press finish.", "በፈረንሳይ ፕሬስ የሚዘጋጅ ጠንካራ ቡና።"],
      ["hot-chocolate", "Hot Chocolate", "ሙቅ ቸኮሌት", 173, "Rich melted chocolate with steamed milk.", "በወተት የቀለጠ ሙቅ ቸኮሌት።"],
      ["hot-mocha", "Hot Mocha", "ሙቅ ሞካ", 155, "Espresso and chocolate topped with milk foam.", "ኤስፕሬሶና ቸኮሌት በአረፋ ወተት የተጌጠ።"],
      ["italino", "Italino", "ኢታሊኖ", 144, "Smooth Italian-style milky coffee.", "ለስላሳ የኢጣሊያ ዘይቤ የወተት ቡና።"],
      ["macchiato", "Macchiato", "ማኪያቶ", 113, "Espresso marked with a spoon of velvety milk foam.", "ኤስፕሬሶ በትንሽ አረፋ ወተት የተጌጠ።", { featured: true }],
      ["nirvana", "Nirvana", "ኒርቫና", 117, "Our signature smooth house blend.", "የቤቱ ልዩ ለስላሳ ቅይጥ ቡና።", { popular: true }],
      ["nirvana-with-honey", "Nirvana with Honey", "ኒርቫና በማር", 149, "House blend sweetened with natural honey.", "በተፈጥሮ ማር የተጣፈጠ የቤቱ ቅይጥ።"],
      ["sip-coffee", "Sip Coffee", "ሲፕ ቡና", 217, "Our signature house coffee — aromatic, balanced and unforgettable.", "የቤቱ ልዩ ቡና — መዓዛ ያለና ሚዛናዊ።", { featured: true }],
      ["fasting-steamed-milk", "Fasting Steamed Milk", "የጾም የእንፋሎት ወተት", 108, "Warm steamed soy milk.", "ሞቅ ያለ የአኩሪ አተር ወተት።"],
      ["steamed-milk", "Steamed Milk", "የእንፋሎት ወተት", 105, "Simple, warm steamed milk.", "ቀላል ሞቅ ያለ የእንፋሎት ወተት።"],
      ["milk", "Milk", "ወተት", 130, "A glass of fresh milk, hot or cold.", "አንድ ብርጭቆ ትኩስ ወተት።"],
    ],
  },
  {
    slug: "tea",
    name: "Tea",
    nameAm: "ሻይ",
    desc: "Black, spiced and ginger teas — brewed strong and served hot.",
    descAm: "ጥቁር፣ ቅመምና ዝንጅብል ሻይ — ጠንካራ ተልቶ በሞቀ የሚቀርብ።",
    items: [
      ["english-tea", "English Tea", "እንግሊዝ ሻይ", 43, "Classic black tea served with lemon.", "ከሎሚ ጋር የሚቀርብ ክላሲክ ጥቁር ሻይ።"],
      ["flavor-tea", "Flavor Tea", "ቅመም ሻይ", 52, "Black tea scented with seasonal fruit flavours.", "በወቅቱ ፍራፍሬ ጣዕም የተዘጋጀ ጥቁር ሻይ።"],
      ["ginger-tea", "Ginger Tea", "ዝንጅብል ሻይ", 52, "Fresh ginger simmered into a warming tea.", "ትኩስ ዝንጅብል ተፈልቶ የሚዘጋጅ ሻይ።"],
      ["ginger-with-milk", "Ginger With Milk", "ዝንጅብል በወተት", 104, "Ginger tea with hot milk.", "የዝንጅብል ሻይ ከሞቀ ወተት ጋር።"],
      ["ginger-with-honey", "Ginger With Honey", "ዝንጅብል በማር", 61, "Ginger tea sweetened with honey.", "በማር የተጣፈጠ የዝንጅብል ሻይ።"],
      ["orange-tea", "Orange Tea", "ብርቱካን ሻይ", 52, "Black tea infused with orange peel.", "በብርቱካን ቅርፊት የተዘጋጀ ጥቁር ሻይ።"],
      ["special-tea", "Special Tea", "ልዩ ሻይ", 139, "House tea with spices, honey and citrus.", "በቅመም፣ በማርና በሎሚ የተዘጋጀ የቤቱ ልዩ ሻይ።"],
      ["tea-with-milk", "Tea With Milk", "ሻይ በወተት", 157, "Strong black tea with steamed milk.", "ጠንካራ ጥቁር ሻይ ከሞቀ ወተት ጋር።"],
    ],
  },
  {
    slug: "cold-drinks",
    name: "Cold Drinks",
    nameAm: "ቀዝቃዛ መጠጦች",
    desc: "Iced coffees, frappes, mojitos, milkshakes and smoothies — chilled to refresh.",
    descAm: "አይስድ ቡና፣ ፍራፔ፣ ሞሂቶ፣ ሚልክሼክና ስሙዚ — ቀዝቅዘው የሚያድሱ።",
    items: [
      ["iced-caramel-macchiato", "Iced Caramel Macchiato", "አይስድ ካራሜል ማኪያቶ", 207, "Chilled milk and espresso with caramel syrup over ice.", "በበረዶ ላይ ኤስፕሬሶና ወተት ከካራሜል ሶስ ጋር።"],
      ["ice-coffee", "Ice Coffee", "አይስ ኮፊ", 134, "Cold-brewed coffee served over ice.", "በበረዶ ላይ የሚቀርብ ቀዝቃዛ ቡና።"],
      ["ice-latte", "Ice Latte", "አይስ ላቴ", 190, "Espresso and cold milk poured over ice.", "ኤስፕሬሶና ቀዝቃዛ ወተት በበረዶ ላይ።", { popular: true }],
      ["lemon-ice-tea", "Lemon Ice Tea", "የሎሚ አይስ ቲ", 113, "Chilled black tea with fresh lemon.", "ቀዝቃዛ ጥቁር ሻይ ከትኩስ ሎሚ ጋር።"],
      ["plain-ice-tea", "Plain Ice Tea", "ቀላል አይስ ቲ", 43, "Simple, refreshing iced tea.", "ቀላልና የሚያድስ አይስ ቲ።"],
      ["watermelon-iced-tea", "Watermelon Iced Tea", "የሐብሐብ አይስድ ቲ", 117, "Iced tea with fresh watermelon juice.", "አይስድ ቲ ከትኩስ የሐብሐብ ጭማቂ ጋር።"],
      ["black-white-frappe", "Black & White Frappe", "ብላክ ኤንድ ዋይት ፍራፔ", 304, "Blended mocha and vanilla frappe with whipped cream.", "የተቀላቀለ ሞካና ቫኒላ ፍራፔ ከክሬም ጋር።"],
      ["caramel-frappe", "Caramel Frappe", "ካራሜል ፍራፔ", 304, "Blended coffee frappe with caramel and cream.", "በካራሜልና በክሬም የተዘጋጀ ፍራፔ።", { popular: true }],
      ["coffee-mocha-frappe", "Coffee Mocha Frappe", "ኮፊ ሞካ ፍራፔ", 274, "Chocolate and coffee blended ice with cream.", "ቸኮሌትና ቡና ተቀላቅለው የሚሰራ ፍራፔ።"],
      ["cookies-frappe", "Cookies Frappe", "ኩኪስ ፍራፔ", 304, "Blended frappe with crushed cookies.", "በተፈጨ ኩኪስ የተዘጋጀ ፍራፔ።"],
      ["honey-caramel-frappe", "Honey Caramel Frappe", "ማር ካራሜል ፍራፔ", 306, "Caramel frappe sweetened with honey.", "በማር የተጣፈጠ የካራሜል ፍራፔ።"],
      ["jump-frappe", "Jump Frappe", "ጃምፕ ፍራፔ", 273, "An invigorating coffee frappe for a quick lift.", "በፍጥነት ኃይል ለሚሰጥ የተዘጋጀ የቡና ፍራፔ።"],
      ["jump-start", "Jump Start", "ጃምፕ ስታርት", 267, "Double coffee blend with a hint of vanilla.", "ድርብ ቡና ከቫኒላ ጣዕም ጋር።"],
      ["mac-frappe", "Mac Frappe", "ማክ ፍራፔ", 304, "Macchiato-style blended frappe.", "በማኪያቶ ዘይቤ የተዘጋጀ ፍራፔ።"],
      ["vanilla-frappe", "Vanilla Frappe", "ቫኒላ ፍራፔ", 304, "Creamy vanilla blended frappe.", "ክሬም ያለው የቫኒላ ፍራፔ።"],
      ["pineapple-mojito", "Pineapple Mojito", "ፓይናፕል ሞሂቶ", 282, "Pineapple, mint and lime over crushed ice.", "አናናስ፣ ንጥር ኤልና ሎሚ በተፈጨ በረዶ ላይ።"],
      ["strawberry-mojito", "Strawberry Mojito", "ስትሮቤሪ ሞሂቶ", 282, "Strawberry, mint and lime soda over ice.", "እንጆሪ፣ ንጥር ኤልና ሎሚ ከሶዳ ጋር።"],
      ["virgin-mojito", "Virgin Mojito", "ቨርጂን ሞሂቶ", 200, "Classic mint, lime and soda refresher.", "ንጥር ኤል፣ ሎሚና ሶዳ የተቀላቀለበት ትኩስ መጠጥ።", { popular: true }],
      ["watermelon-mojito", "Watermelon Mojito", "የሐብሐብ ሞሂቶ", 282, "Watermelon, mint and lime over ice.", "ሐብሐብ፣ ንጥር ኤልና ሎሚ በበረዶ ላይ።"],
      ["banana-milkshake", "Banana Milkshake", "ባናና ሚልክሼክ", 270, "Ripe banana blended with cold milk and ice cream.", "የበሰለ ሙዝ ከቀዝቃዛ ወተትና አይስክሬም ጋር።"],
      ["caramel-milkshake", "Caramel Milkshake", "ካራሜል ሚልክሼክ", 270, "Creamy milkshake with caramel sauce.", "በካራሜል ሶስ የተዘጋጀ ሚልክሼክ።"],
      ["chocolate-milkshake", "Chocolate Milkshake", "ቸኮሌት ሚልክሼክ", 270, "Rich chocolate milkshake topped with cream.", "በክሬም የተጌጠ የቸኮሌት ሚልክሼክ።", { featured: true }],
      ["date-caramel-milkshake", "Date Caramel Milkshake", "ደቀል ካራሜል ሚልክሼክ", 286, "Caramel milkshake blended with natural dates.", "በተፈጥሮ ደቀል የተቀላቀለ የካራሜል ሚልክሼክ።"],
      ["protein-shake", "Protein Shake", "ፕሮቲን ሼክ", 279, "Banana, milk and whey protein blended smooth.", "ሙዝ፣ ወተትና ፕሮቲን ተቀላቅለው የሚሰራ ሼክ።"],
      ["strawberry-milkshake", "Strawberry Milkshake", "ስትሮቤሪ ሚልክሼክ", 278, "Fresh strawberries blended with milk and ice cream.", "ትኩስ እንጆሪ ከወተትና አይስክሬም ጋር።"],
      ["vanilla-milkshake", "Vanilla Milkshake", "ቫኒላ ሚልክሼክ", 270, "Classic vanilla milkshake with whipped cream.", "በክሬም የተጌጠ ክላሲክ የቫኒላ ሚልክሼክ።"],
      ["checa-fruit-smoothie", "Checa Fruit Smoothie", "ቼካ ፍራፍሩት ስሙዚ", 304, "Hearty fruit smoothie with barley, honey and banana.", "በገብስ፣ በማርና በሙዝ የተዘጋጀ አጥጋቢ ስሙዚ።"],
      ["flaxseed-smoothie", "Flaxseed Smoothie", "የተልባ ስሙዚ", 225, "Flaxseed, banana and milk blended smooth.", "ተልባ፣ ሙዝና ወተት ተቀላቅለው የሚሰራ ስሙዚ።"],
      ["water-05", "Water 0.5L", "ውሃ 0.5 ሊትር", 43, "Chilled bottled water, 500 ml.", "ቀዝቃዛ የጠርሙስ ውሃ 500 ሚሊ ሊትር።"],
    ],
  },
  {
    slug: "cakes-desserts",
    name: "Cakes & Desserts",
    nameAm: "ኬኮችና ጣፋጭ ምግቦች",
    desc: "Cakes, cookies and sweet treats baked fresh in our kitchen.",
    descAm: "በኩሽናችን ትኩስ የሚጋገሩ ኬኮች፣ ኩኪስና ጣፋጭ ምግቦች።",
    items: [
      ["english-cake", "English Cake", "እንግሊዝ ኬክ", 87, "Light, buttery loaf cake, perfect with coffee.", "ከቡና ጋር ተስማሚ የሆነ ቀላል ቅቤ ኬክ።"],
      ["millifoni", "Millifoni", "ሚሊፎኒ", 216, "Layered puff pastry with cream and chocolate.", "በክሬምና ቸኮሌት የተዘጋጀ ባለብዙ ንብርብር ኬክ።"],
      ["cookies-quarter", "Cookies 1/4 kg", "ኩኪስ 1/4 ኪሎ", 174, "Quarter kilo of freshly baked butter cookies.", "ሩብ ኪሎ ትኩስ የተጋገሩ ኩኪስ።"],
      ["cookies-half", "Cookies 1/2 kg", "ኩኪስ 1/2 ኪሎ", 346, "Half kilo of freshly baked butter cookies.", "ግማሽ ኪሎ ትኩስ የተጋገሩ ኩኪስ።"],
      ["cookies-one", "Cookies 1 kg", "ኩኪስ 1 ኪሎ", 695, "One kilo of freshly baked butter cookies — great for sharing.", "አንድ ኪሎ ትኩስ የተጋገሩ ኩኪስ ለመጋራት።"],
      ["maffle-cake", "Maffle Cake", "ማፍል ኬክ", 87, "Individual waffle-style cake with a crisp shell.", "ነጠላ የዋፍል ዘይቤ ኬክ።"],
      ["circle-torta-special", "Circle Torta Special", "ክብ ቶርታ ልዩ", 1652, "Round celebration cake — choose your flavour and message.", "ክብ የበዓል ኬክ — ጣዕምና መልእክት ይምረጡ።", { featured: true }],
      ["rectangle-torta-cake", "Rectangle Torta Cake", "አራት ማዕዘን ቶርታ ኬክ", 1913, "Rectangular celebration cake — perfect for gatherings and offices.", "ለጉባኤዎችና ለቢሮዎች ተስማሚ አራት ማዕዘን ኬክ።"],
    ],
  },
  {
    slug: "extras",
    name: "Extras",
    nameAm: "ተጨማሪዎች",
    desc: "Little add-ons that make the meal yours — bread, injera, sauces and more.",
    descAm: "ምግብዎን የሚያልዙ ትንንሽ ተጨማሪዎች — ዳቦ፣ እንጀራ፣ ሶስና ሌሎችም።",
    items: [
      ["extra-bread", "Extra Bread", "ተጨማሪ ዳቦ", 35, "A fresh bread roll on the side.", "ተጨማሪ ትኩስ ዳቦ።"],
      ["extra-injera", "Extra Injera", "ተጨማሪ እንጀራ", 35, "One extra injera to go with your meal.", "ከምግብዎ ጋር አንድ ተጨማሪ እንጀራ።"],
      ["extra-ketchup", "Extra Ketchup", "ተጨማሪ ኬችአፕ", 64, "A portion of house ketchup.", "አንድ የቤቱ ኬችአፕ።"],
      ["extra-honey", "Extra Honey", "ተጨማሪ ማር", 22, "A drizzle of pure honey.", "ትንሽ ንጹህ ማር።"],
      ["extra-chili", "Extra Chili", "ተጨማሪ ቃሪያ", 70, "Spicy house chili sauce.", "የቤቱ ቅመም ቃሪያ ሶስ።"],
      ["extra-mayo", "Extra Mayo", "ተጨማሪ ማዮኔዝ", 70, "A portion of creamy mayonnaise.", "አንድ የክሬም ማዮኔዝ።"],
      ["extra-tuna", "Extra Tuna", "ተጨማሪ ቱና", 134, "An extra scoop of tuna mix.", "ተጨማሪ የቱና ድብልቅ።"],
      ["extra-egg", "Extra Egg", "ተጨማሪ እንቁላል", 52, "One extra egg, cooked your way.", "አንድ ተጨማሪ እንቁላል።"],
      ["extra-lomi", "Extra Lomi", "ተጨማሪ ሎሚ", 13, "A wedge of fresh lime.", "ትኩስ ሎሚ።"],
    ],
  },
];

const addOns = [
  { slug: "extra-egg", name: "Extra Egg", nameAm: "ተጨማሪ እንቁላል", price: 52 },
  { slug: "extra-honey", name: "Extra Honey", nameAm: "ተጨማሪ ማር", price: 22 },
  { slug: "extra-tuna", name: "Extra Tuna", nameAm: "ተጨማሪ ቱና", price: 134 },
  { slug: "extra-mayo", name: "Extra Mayo", nameAm: "ተጨማሪ ማዮኔዝ", price: 70 },
  { slug: "extra-chili", name: "Extra Chili", nameAm: "ተጨማሪ ቃሪያ", price: 70 },
  { slug: "extra-bread", name: "Extra Bread", nameAm: "ተጨማሪ ዳቦ", price: 35 },
  { slug: "extra-injera", name: "Extra Injera", nameAm: "ተጨማሪ እንጀራ", price: 35 },
  { slug: "extra-ketchup", name: "Extra Ketchup", nameAm: "ተጨማሪ ኬችአፕ", price: 64 },
  { slug: "extra-lomi", name: "Extra Lime", nameAm: "ተጨማሪ ሎሚ", price: 13 },
];

const eventTypes: [slug: string, name: string, nameAm: string, desc: string, descAm: string][] = [
  ["weddings", "Weddings", "ሠርግ", "Full catering and service for your big day.", "ለታላቁ ቀንዎ ሙሉ የምግብና የአገልግሎት ድጋፍ።"],
  ["birthdays", "Birthdays", "የልደት በዓል", "Cakes, bites and drinks for every age.", "ለሁሉም እድሜ ኬኮች፣ መክሰሶችና መጠጦች።"],
  ["corporate-events", "Corporate Events", "የኩባንያ ዝግጅቶች", "Polished catering for launches, retreats and more.", "ለማስጀመሪያዎችና ለሌሎች ዝግጅቶች የተዘጋጀ አገልግሎት።"],
  ["business-meetings", "Business Meetings", "የቢዝነስ ስብሰባዎች", "Coffee, snacks and working lunches delivered on time.", "ቡና፣ መክሰስና የስራ ምሳ በሰዓቱ የሚቀርብ።"],
  ["conferences", "Conferences", "ጉባኤዎች", "Refreshments and meals for multi-day conferences.", "ለብዙ ቀን ጉባኤዎች መክሰስና ምግቦች።"],
  ["graduations", "Graduations", "የምርቃት በዓል", "Celebrate the milestone with family-style feasts.", "እንደ ቤተሰብ አብሮ በመመገብ የምርቃት በዓልን ያክብሩ።"],
  ["private-parties", "Private Parties", "የግል ድግሶች", "Custom menus for showers, anniversaries and more.", "ለተለያዩ ድግሶች በልኩ የሚዘጋጅ ምናሌ።"],
  ["family-gatherings", "Family Gatherings", "የቤተሰብ ስብሰባዎች", "Generous platters for weekends and holidays.", "ለሳምንት መጨረሻና ለበዓላት የተትረፈረፈ የምግብ ማድረሻ።"],
  ["other-events", "Other Events", "ሌሎች ዝግጅቶች", "Planning something else? We will tailor a package for you.", "ሌላ ዝግጅት አላችሁ? በልኩ እንዘጋጅላችኋለን።"],
];

async function main() {
  console.log("Seeding Sip Coffee…");

  // ── Roles & admin ─────────────────────────────────────────────
  const roles = [
    { name: "ADMIN", description: "Full access including settings, staff accounts and reports", permissions: ["dashboard", "menu", "orders", "catering", "customers", "reviews", "reports", "settings", "users"] },
    { name: "MANAGER", description: "Day-to-day operations: menu, orders, catering, customers, reviews, reports", permissions: ["dashboard", "menu", "orders", "catering", "customers", "reviews", "reports"] },
    { name: "STAFF", description: "Order and catering fulfilment only", permissions: ["dashboard", "orders", "catering"] },
  ];
  for (const r of roles) {
    await prisma.role.upsert({ where: { name: r.name }, update: { description: r.description, permissions: r.permissions }, create: r });
  }

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@sipcoffee.et").toLowerCase();
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "ADMIN" } });
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || adminPassword.length < 8) {
      throw new Error("ADMIN_PASSWORD must be set in .env (8+ characters) to create the first administrator account.");
    }
    await prisma.user.create({ data: { email: adminEmail, name: "Sip Coffee Admin", passwordHash: await hashPassword(adminPassword), roleId: adminRole.id } });
    console.log(`  ✓ Admin user created: ${adminEmail}`);
  } else {
    console.log(`  • Admin user already exists: ${adminEmail}`);
  }

  // ── Add-ons ───────────────────────────────────────────────────
  const addOnMap = new Map<string, string>();
  for (let i = 0; i < addOns.length; i++) {
    const a = addOns[i];
    const existing = await prisma.addOn.findFirst({ where: { name: a.name } });
    const rec = existing
      ? await prisma.addOn.update({ where: { id: existing.id }, data: { nameAm: a.nameAm, price: a.price, sortOrder: i } })
      : await prisma.addOn.create({ data: { name: a.name, nameAm: a.nameAm, price: a.price, sortOrder: i } });
    addOnMap.set(a.slug, rec.id);
  }
  const addonsForCategory: Record<string, string[]> = {
    "traditional-food": ["extra-injera", "extra-bread", "extra-chili"],
    breakfast: ["extra-egg", "extra-bread", "extra-honey", "extra-chili"],
    "burger-sandwich": ["extra-egg", "extra-mayo", "extra-chili", "extra-bread"],
    wraps: ["extra-egg", "extra-mayo", "extra-chili"],
    "fast-food": ["extra-mayo", "extra-chili"],
    pasta: ["extra-tuna", "extra-chili"],
  };

  // ── Menu catalog ──────────────────────────────────────────────
  let productCount = 0;
  for (let ci = 0; ci < catalog.length; ci++) {
    const c = catalog[ci];
    const category = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, nameAm: c.nameAm, description: c.desc, descriptionAm: c.descAm, sortOrder: ci, isActive: true, image: `/images/categories/${c.slug}.jpg` },
      create: { slug: c.slug, name: c.name, nameAm: c.nameAm, description: c.desc, descriptionAm: c.descAm, sortOrder: ci, image: `/images/categories/${c.slug}.jpg` },
    });
    for (let pi = 0; pi < c.items.length; pi++) {
      const [slug, name, nameAm, price, desc, descAm, opts] = c.items[pi];
      const product = await prisma.product.upsert({
        where: { slug },
        update: {
          categoryId: category.id, name, nameAm, description: desc, descriptionAm: descAm, basePrice: price,
          isFeatured: !!opts?.featured, isPopular: !!opts?.popular, sortOrder: pi, prepMinutes: opts?.prep ?? null,
        },
        create: {
          categoryId: category.id, slug, name, nameAm, description: desc, descriptionAm: descAm, basePrice: price,
          isFeatured: !!opts?.featured, isPopular: !!opts?.popular, sortOrder: pi, prepMinutes: opts?.prep ?? null,
        },
      });
      productCount++;

      // Variants (Regular / Large) for items flagged with sizes
      await prisma.productVariant.deleteMany({ where: { productId: product.id } });
      if (opts?.sizes) {
        const largeDelta = Math.max(10, Math.round((price * 0.25) / 5) * 5);
        await prisma.productVariant.createMany({
          data: [
            { productId: product.id, name: "Regular", nameAm: "መደበኛ", priceDelta: 0, isDefault: true, sortOrder: 0 },
            { productId: product.id, name: "Large", nameAm: "ትልቅ", priceDelta: largeDelta, sortOrder: 1 },
          ],
        });
      }

      // Add-ons
      await prisma.productAddOn.deleteMany({ where: { productId: product.id } });
      if (opts?.addons) {
        const slugs = addonsForCategory[c.slug] || [];
        for (let ai = 0; ai < slugs.length; ai++) {
          const addOnId = addOnMap.get(slugs[ai]);
          if (addOnId) await prisma.productAddOn.create({ data: { productId: product.id, addOnId, sortOrder: ai } });
        }
      }
    }
  }
  console.log(`  ✓ ${catalog.length} categories, ${productCount} products`);

  // ── Event types ───────────────────────────────────────────────
  for (let i = 0; i < eventTypes.length; i++) {
    const [slug, name, nameAm, description, descriptionAm] = eventTypes[i];
    await prisma.eventType.upsert({ where: { slug }, update: { name, nameAm, description, descriptionAm, sortOrder: i }, create: { slug, name, nameAm, description, descriptionAm, sortOrder: i } });
  }

  // ── Catering packages (no invented prices — admins set pricing) ──
  const packages = [
    {
      slug: "basic", name: "Basic Package", nameAm: "መሠረታዊ ፓኬጅ", pricing: PackagePricing.CUSTOM, price: null as number | null, sortOrder: 0, isFeatured: false, minGuests: 10, maxGuests: 50,
      description: "A straightforward catering package with a basic food selection, beverages and standard serving arrangements.",
      descriptionAm: "መሠረታዊ የምግብ ምርጫ፣ መጠጦችና መደበኛ የአቀራረብ ዝግጅት ያለው ቀላል የኬተሪንግ ፓኬጅ።",
      features: ["Basic food selection", "Beverage selection", "Standard serving arrangements"],
      featuresAm: ["መሠረታዊ የምግብ ምርጫ", "የመጠጥ ምርጫ", "መደበኛ የአቀራረብ ዝግጅት"],
    },
    {
      slug: "standard", name: "Standard Package", nameAm: "መደበኛ ፓኬጅ", pricing: PackagePricing.CUSTOM, price: null, sortOrder: 1, isFeatured: true, minGuests: 20, maxGuests: 150,
      description: "An expanded food selection with beverage options and more menu variety for larger gatherings.",
      descriptionAm: "ለትልቅ ስብሰባ የተስፋፋ የምግብ ምርጫ፣ የመጠጥ አማራጮችና ብዙ የምናሌ ልዩነት ያለው ፓኬጅ።",
      features: ["Expanded food selection", "Beverage options", "More menu variety", "Standard serving arrangements"],
      featuresAm: ["የተስፋፋ የምግብ ምርጫ", "የመጠጥ አማራጮች", "ብዙ የምናሌ ልዩነት", "መደበኛ የአቀራረብ ዝግጅት"],
    },
    {
      slug: "premium", name: "Premium Package", nameAm: "ፕሪሚየም ፓኬጅ", pricing: PackagePricing.CUSTOM, price: null, sortOrder: 2, isFeatured: false, minGuests: 30, maxGuests: 400,
      description: "Premium food selections, expanded beverage options and enhanced presentation and service options.",
      descriptionAm: "ፕሪሚየም የምግብ ምርጫ፣ የተስፋፉ የመጠጥ አማራጮችና የተሻሻለ የአቀራረብና የአገልግሎት ዝግጅት።",
      features: ["Premium food selections", "Expanded beverage options", "Enhanced presentation", "Enhanced service options"],
      featuresAm: ["ፕሪሚየም የምግብ ምርጫ", "የተስፋፉ የመጠጥ አማራጮች", "የተሻሻለ አቀራረብ", "የተሻሻለ የአገልግሎት ዝግጅት"],
    },
    {
      slug: "custom", name: "Custom Package", nameAm: "ብጁ ፓኬጅ", pricing: PackagePricing.CUSTOM, price: null, sortOrder: 3, isFeatured: false, minGuests: null, maxGuests: null,
      description: "Build your own catering menu — choose exactly the dishes, beverages and services your event needs.",
      descriptionAm: "የራስዎን የኬተሪንግ ምናሌ ይሥሩ — ለዝግጅትዎ የሚያስፈልጉትን ምግቦች፣ መጠጦችና አገልግሎቶች ይምረጡ።",
      features: ["Choose any dishes from our menu", "Pick your beverages", "Add service and setup options", "Flexible guest count"],
      featuresAm: ["ከምናሌያችን ማንኛውንም ምግብ ይምረጡ", "መጠጦችዎን ይምረጡ", "የአገልግሎትና የዝግጅት አማራጮችን ይጨምሩ", "ተለዋዋጭ የእንግዶች ብዛት"],
    },
  ];
  for (const p of packages) {
    await prisma.cateringPackage.upsert({
      where: { slug: p.slug },
      update: { name: p.name, nameAm: p.nameAm, description: p.description, descriptionAm: p.descriptionAm, pricing: p.pricing, price: p.price, minGuests: p.minGuests, maxGuests: p.maxGuests, features: p.features, featuresAm: p.featuresAm, sortOrder: p.sortOrder, isFeatured: p.isFeatured },
      create: p,
    });
  }

  // ── Catering services (pricing configurable in admin) ─────────
  const services: [string, string, string, number, string][] = [
    ["Event setup & decoration", "የዝግጅት ዝግጅትና ጌጣጌጥ", "On-site setup of tables, linens and decor before guests arrive.", 0, "FLAT"],
    ["Serving staff", "አገልጋዮች", "Trained waiting staff for plated or buffet service (per staff member).", 0, "FLAT"],
    ["Tables, chairs & linens", "ጠረጴዛ፣ ወንበርና ልብስ", "Rental of tables, chairs and table linens for the event.", 0, "FLAT"],
    ["Beverage station", "የመጠጥ ጣቢያ", "Dedicated juice, coffee and soft-drink station with cups.", 0, "FLAT"],
    ["Tableware & disposables", "የመመገቢያ ቁሳቁሶች", "Plates, cutlery, cups and napkins for every guest.", 0, "PER_GUEST"],
    ["Cleanup service", "የጽዳት አገልግሎት", "Post-event cleanup and removal of catering equipment.", 0, "FLAT"],
  ];
  for (let i = 0; i < services.length; i++) {
    const [name, nameAm, description, price, unit] = services[i];
    const existing = await prisma.cateringService.findFirst({ where: { name } });
    if (!existing) await prisma.cateringService.create({ data: { name, nameAm, description, price, unit, sortOrder: i } });
  }

  // ── Restaurant settings (business details intentionally blank for admin) ──
  await prisma.restaurantSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      name: "Sip Coffee",
      nameAm: "ሲፕ ኮፊ",
      tagline: "Coffee · Kitchen · Catering",
      taglineAm: "ቡና · ኩሽና · ኬተሪንግ",
      logoUrl: "/brand/logo-512.png",
      heroTitle: "Sip together, stay forever.",
      heroTitleAm: "አብረን እንጨፍር፣ ለዘላለም እንቆይ።",
      heroSubtitle: "Slow-brewed coffee, comfort food from our kitchen and full-service catering — delivered, picked up or served at your event.",
      heroSubtitleAm: "ቀስ ብሎ የሚፈላ ቡና፣ ከኩሽናችን የሚዘጋጅ ጣፋጭ ምግብና ሙሉ የኬተሪንግ አገልግሎት — በማድረስ፣ በመውሰድ ወይም በዝግጅትዎ ላይ።",
      heroImage: "/images/hero.jpg",
      aboutTitle: "Good coffee. Great people. Stronger together.",
      aboutTitleAm: "ጥሩ ቡና። ጥሩ ሰዎች። አብረን ይበረታል።",
      aboutText: "Sip Coffee is a neighbourhood coffee house and kitchen built around one simple idea: good things happen when people sit down together. We roast and brew with care, cook honest food made to order, and bring the same warmth to every table — whether that is your morning macchiato, a family dinner delivery or a celebration for two hundred guests.",
      aboutTextAm: "ሲፕ ኮፊ በአንድ ቀላል ሀሳብ የተመሠረተ የአካባቢ የቡና ቤትና ኩሽና ነው፡ ሰዎች አብረው ሲቀመጡ ጥሩ ነገር ይሆናል። በጥንቃቄ እናዘጋጃለን፣ በትዕዛዝ የሚዘጋጅ ታማኝ ምግብ እናበስላለን፣ በየጠረጴዛው ላይ ተመሳሳይ ሞቅ ያለ አቀባበል እናቀርባለን — የጠዋት ማኪያቶዎ ቢሆን፣ የቤተሰብ እራት ቢደርስልዎ ወይም ለሁለት መቶ እንግዶች የበዓል ድግስ ቢሆን።",
      aboutImage: "/images/about.jpg",
      phone: "",
      email: "",
      address: "",
      addressAm: "",
      city: "",
      openingHours: [],
      openingHoursAm: [],
      cateringIntro: "From intimate dinners to milestone celebrations, Sip Coffee brings the full kitchen to your venue — food, beverages and on-site service planned around your guests. Every request receives a personal quotation before anything is confirmed.",
      cateringIntroAm: "ከትንንሽ እራቶች እስከ ታላላቅ በዓላት፣ ሲፕ ኮፊ ሙሉ ኩሽናውን ወደ ዝግጅትዎ ያመጣል — ምግብ፣ መጠጥና በቦታው ላይ አገልግሎት በእንግዶችዎ ብዛት ተመጣጣኝ። ማንኛውም ጥያቄ ከመረጋገጡ በፊት የግል ዋጋ ይዘጋጅለታል።",
      cateringImage: "/images/catering.jpg",
    },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
