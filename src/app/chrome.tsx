import { demoOnly } from '@/lib/demo-only';
import type { ReactNode } from 'react';
import { ButtonLink, SiteFooter, SiteNav } from '@/factory/ui/ui';
import { demoHome } from '@/content/demo-home';
import { site } from '@/content/site';

/** The nav and footer every page shares. */
export function Chrome({ children }: { children: ReactNode }) {
  return (
    <div id="top">
      <SiteNav name={site.name} home="/" links={site.nav} action={<ButtonLink href={site.action.href} className="max-sm:hidden">{demoOnly() ? demoHome.action.label : site.action.label}</ButtonLink>} />
      <main>{children}</main>
      <SiteFooter name={site.name} note={site.footer.note} columns={site.footer.columns} legal={site.footer.legal} />
    </div>
  );
}
