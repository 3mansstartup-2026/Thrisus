import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  getStorefrontPolicy,
  listStorefrontPolicies,
} from "@/lib/seo/storefront-policies";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = getStorefrontPolicy(slug);

  if (!policy) {
    return {
      title: "Policy Not Found | THRISUS Royal Adornments",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${policy.title} | THRISUS Royal Adornments`,
    description: policy.summary,
    robots: { index: false, follow: false },
  };
}

/**
 * Public storefront care and policy pages (`/policies/[slug]`) linked from footer
 * navigation. Remains marked noindex with draft acceptance badges until client sign-off.
 */
export default async function StorefrontPolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = getStorefrontPolicy(slug);

  if (!policy) {
    notFound();
  }

  const allPolicies = listStorefrontPolicies();

  return (
    <StorefrontShell>
      <div className="thrisus-account-page" data-testid={`policy-page-${policy.slug}`}>
        <header className="thrisus-account-header">
          <div>
            <Badge tone="gold">{policy.approvalStatus}</Badge>
            <h1>{policy.title}</h1>
            <p className="auth-lead">{policy.summary}</p>
          </div>
        </header>

        <nav aria-label="Care and policy sections">
          <ul className="thrisus-account-nav__list">
            {allPolicies.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/policies/${item.slug}`}
                  className="thrisus-account-nav__link"
                  aria-current={item.slug === policy.slug ? "page" : undefined}
                >
                  {item.shortLabel}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="thrisus-admin-cards">
          {policy.sections.map((section) => (
            <section key={section.heading} className="smoke-card">
              <h2>{section.heading}</h2>
              <ul
                style={{
                  margin: "0.5rem 0 0",
                  paddingLeft: "1.25rem",
                  display: "grid",
                  gap: "0.5rem",
                }}
              >
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div
          className="thrisus-plp__empty-actions"
          style={{ justifyContent: "flex-start" }}
        >
          <Button href="/collections" variant="primary">
            Browse Collections
          </Button>
          <Button href="/contact" variant="outline">
            Contact &amp; Support Status
          </Button>
        </div>
      </div>
    </StorefrontShell>
  );
}
