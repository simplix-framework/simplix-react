
import { LinkPlugin } from '@platejs/link/react'

import { LinkElement } from '../components/link-node'
import { LinkFloatingToolbar } from '../components/link-toolbar'

/** A scheme (`https:`, `mailto:`), a path of this site or a place on the page, which an address is left as it was typed for. */
const WHOLE_ADDRESS = /^(?:[a-z][a-z0-9+.-]*:|[/#])/i

/** An address as people write it, without its scheme (`www.example.com`, `visit@example.com`), as a link needs it. */
export function linkAddress(typed: string): string {
  // What was pasted with a blank around it comes encoded.
  const address = typed.replace(/^(?:\s|%20)+|(?:\s|%20)+$/g, '')
  if (address === '' || WHOLE_ADDRESS.test(address)) return address
  return /^[^\s/@]+@[^\s/@]+$/.test(address) ? `mailto:${address}` : `https://${address}`
}

/**
 * Link functionality with floating toolbar
 */
export const LinkKit = [
  LinkPlugin.configure({
    options: { transformInput: linkAddress },
    render: {
      node: LinkElement,
      afterEditable: () => <LinkFloatingToolbar />,
    },
  }),
]
