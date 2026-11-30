import type { APIRoute } from 'astro'
import type { Language } from '@/i18n/config'
import { getCollection, render } from 'astro:content'
import { allLocales, defaultLocale } from '@/config'
import { getPostPath } from '@/i18n/path'
import { getPostDescription } from '@/utils/description'

export const GET: APIRoute = async () => {
  const posts = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft)
  const entries = await Promise.all(posts.map(async (post) => {
    const { remarkPluginFrontmatter } = await render(post)
    const languages: Language[] = post.data.lang
      ? [post.data.lang]
      : [...allLocales]
    return {
      title: post.data.title,
      urls: Object.fromEntries(languages.map(lang => [
        lang,
        getPostPath(post.data.abbrlink || post.id, lang),
      ])),
      tags: post.data.tags,
      date: post.data.published.toISOString().slice(0, 10),
      description: getPostDescription(post, 'list'),
      text: [
        remarkPluginFrontmatter.searchText as string | undefined,
        ...post.data.research.map(item => item.label),
      ].filter(Boolean).join(' '),
    }
  }))
  return Response.json({ entries, defaultLocale })
}
