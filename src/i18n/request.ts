import { getRequestConfig } from 'next-intl/server';
import { headers } from 'next/headers';
import prisma from '@/lib/prisma';

export default getRequestConfig(async () => {
  let pathname = '/';
  try {
    const headersList = await headers();
    pathname = headersList.get('x-pathname') || '/';
  } catch {
    pathname = '/';
  }

  const isAdminRoute = pathname.startsWith('/admin');

  // Fetch settings from DB — default 100% Danish (da)
  let activeLanguage = 'da';
  let translationScope = 'all'; // 'frontend_only', 'admin_only', 'all'

  try {
    const langSetting = await prisma.setting.findUnique({ where: { key: 'active_language' } });
    const scopeSetting = await prisma.setting.findUnique({ where: { key: 'translation_scope' } });

    if (langSetting?.value) activeLanguage = langSetting.value;
    if (scopeSetting?.value) translationScope = scopeSetting.value;
  } catch (error) {
    console.error('Failed to fetch i18n settings', error);
  }

  // Determine locale based on scope options
  let locale = 'da';

  if (translationScope === 'all') {
    locale = activeLanguage;
  } else if (translationScope === 'frontend_only') {
    locale = isAdminRoute ? 'da' : activeLanguage;
  } else if (translationScope === 'admin_only') {
    locale = isAdminRoute ? activeLanguage : 'da';
  }

  let messages;
  if (locale === 'da') {
    messages = (await import('../../messages/da.json')).default;
  } else if (locale === 'pt') {
    messages = (await import('../../messages/pt.json')).default;
  } else if (locale === 'fr') {
    messages = (await import('../../messages/fr.json')).default;
  } else if (locale === 'es') {
    messages = (await import('../../messages/es.json')).default;
  } else if (locale === 'de') {
    messages = (await import('../../messages/de.json')).default;
  } else if (locale === 'en') {
    messages = (await import('../../messages/en.json')).default;
  } else {
    locale = 'da';
    messages = (await import('../../messages/da.json')).default;
  }

  return {
    locale,
    messages,
  };
});
