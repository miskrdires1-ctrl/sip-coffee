import { cookies } from "next/headers";
import { cache } from "react";
import { DEFAULT_LANG, LANG_COOKIE, isLang, type Lang } from "./i18n";

export const getLang = cache(async (): Promise<Lang> => {
  const jar = await cookies();
  const value = jar.get(LANG_COOKIE)?.value;
  return isLang(value) ? value : DEFAULT_LANG;
});
