import type { AppProps } from 'next/app'
import Head from 'next/head'

// A very common custom _app: it reads a page prop for <Head>.
// After the bug triggers, `pageProps` is `undefined` and this line throws
// "Cannot destructure property 'title' of 'pageProps' as it is undefined."
export default function App({ Component, pageProps }: AppProps) {
  const { title } = pageProps
  return (
    <>
      <Head>
        <title>{title ?? 'repro'}</title>
      </Head>
      <Component {...pageProps} />
    </>
  )
}
