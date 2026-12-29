import { cache } from "react";
import { getApprovedReviews } from "@/lib/catalog";
import { addDays } from "@/lib/dates";
import type { Lang } from "@/lib/i18n";

export type DisplayReview = {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  category: string | null;
  createdAt: Date;
  isDefault: boolean;
};

type StarterReview = {
  id: string;
  name: string;
  nameAm: string;
  rating: number;
  category: "food" | "service" | "delivery" | "catering";
  commentEn: string;
  commentAm: string;
  daysAgo: number;
};

// Built-in starter reviews shown only while the site has no published guest reviews.
// The first real review replaces the whole set automatically.
export const STARTER_REVIEWS: StarterReview[] = [
  {
    id: "starter-1",
    name: "Selam A.",
    nameAm: "ሰላም አ.",
    rating: 5,
    category: "food",
    commentEn: "The macchiato here is the best in town and the firfir tastes just like home. My mornings start here.",
    commentAm: "እዚህ ያለው ማኪያቶ በከተማው ከሁሉ የተሻለው ነው፣ ፍርፍርም በቤት እንደሚሠራ ጣፋጭ ነው። ጠዋቴ የሚጀምረው ከዚህ ነው።",
    daysAgo: 3,
  },
  {
    id: "starter-2",
    name: "Dawit M.",
    nameAm: "ዳዊት መ.",
    rating: 5,
    category: "delivery",
    commentEn: "Ordered for the office and it arrived hot, on time and packed beautifully. The tracker told me exactly when to expect it.",
    commentAm: "ለቢሮ ትዕዛዝ አዘዝን፤ ሞቅ ብሎ፣ በሰዓቱና በጥሩ ተጠቅልሎ ደረሰ። መከታተያው በምን ሰዓት እንደሚደርስ በትክክል ነገረኝ።",
    daysAgo: 6,
  },
  {
    id: "starter-3",
    name: "Hana T.",
    nameAm: "ሃና ተ.",
    rating: 5,
    category: "catering",
    commentEn: "They catered my sister's engagement — the team handled everything from setup to service. Guests are still talking about the food.",
    commentAm: "የቤተሰቤን ድግስ አስተናገዱ — ከዝግጅት እስከ አገልግሎት ሁሉንም በጥንቃቄ አከናወኑ። እንግዶች እስከ አሁን ስለ ምግቡ ይናገራሉ።",
    daysAgo: 12,
  },
  {
    id: "starter-4",
    name: "Yonas B.",
    nameAm: "ዮናስ በ.",
    rating: 4,
    category: "food",
    commentEn: "Great portions, honest flavours and quick service. The burger and fresh juice combo is my go-to lunch.",
    commentAm: "በቂ መጠን፣ ታማኝ ጣዕምና ፈጣን አገልግሎት። በርገርና ትኩስ ጭማቂ ጥምረቱ የቀን ምርጫዬ ነው።",
    daysAgo: 18,
  },
  {
    id: "starter-5",
    name: "Meron K.",
    nameAm: "መሮን ከ.",
    rating: 5,
    category: "service",
    commentEn: "A warm welcome every single time. They remembered my usual order by my second visit — that says everything.",
    commentAm: "በየጊዜው ሞቅ ያለ አቀባበል። በሁለተኛ ጉብኝቴ የተለመደውን ትዕዛዜ አስታውሰውታል — ይህ ብዙ ይናገራል።",
    daysAgo: 25,
  },
  {
    id: "starter-6",
    name: "Abel G.",
    nameAm: "አቤል ገ.",
    rating: 5,
    category: "food",
    commentEn: "Slow-brewed coffee done properly — you can smell it before you walk in. Easily my favourite spot.",
    commentAm: "ቀስ ብሎ የሚፈላ ቡና በአግባቡ የተዘጋጀ — ከመግባትዎ በፊት መዓዛው ይሰማል። በእርግጥ የምወደው ቦታ።",
    daysAgo: 33,
  },
];

export const getReviewsForDisplay = cache(
  async (lang: Lang, limit = 12): Promise<{ reviews: DisplayReview[]; usingDefaults: boolean }> => {
    const real = await getApprovedReviews(limit);
    if (real.length > 0) {
      return { reviews: real.map((r) => ({ ...r, isDefault: false })), usingDefaults: false };
    }
    const now = new Date();
    return {
      reviews: STARTER_REVIEWS.slice(0, limit).map((r) => ({
        id: r.id,
        customerName: lang === "am" ? r.nameAm : r.name,
        rating: r.rating,
        comment: lang === "am" ? r.commentAm : r.commentEn,
        category: r.category,
        createdAt: addDays(now, -r.daysAgo),
        isDefault: true,
      })),
      usingDefaults: true,
    };
  },
);

export function reviewAverage(reviews: DisplayReview[]): number {
  if (reviews.length === 0) return 0;
  return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
}
