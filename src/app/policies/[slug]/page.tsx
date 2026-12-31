import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { Button } from "@/components/ui/Button";
import { BUSINESS_INFO } from "@/lib/legal/business-info";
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
      title: `Policy Not Found | ${BUSINESS_INFO.brandName}`,
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${policy.title} | ${BUSINESS_INFO.brandName}`,
    description: policy.summary,
    robots: policy.indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

/**
 * Public storefront legal policy and care pages (`/policies/[slug]`) linked from
 * footer navigation. Styled in Royal Ivory (#fdf9f2), Velvet Plum (#250045), and
 * Champagne Gold (#795905 / #fdd177) with section anchors and statutory redressal.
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
      <div
        className="thrisus-account-page"
        data-testid={`policy-page-${policy.slug}`}
        style={{
          backgroundColor: "#fdf9f2",
          color: "#250045",
          borderRadius: "1rem",
          padding: "clamp(1rem, 3vw, 2rem)",
          border: "1px solid rgba(121, 89, 5, 0.25)",
          maxWidth: "100%",
          minWidth: 0,
          overflowX: "hidden",
        }}
      >
        <div
          className="thrisus-account-header"
          style={{
            borderBottom: "1px solid rgba(121, 89, 5, 0.2)",
            paddingBottom: "1rem",
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.5rem",
                alignItems: "center",
                marginBottom: "0.5rem",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "0.25rem 0.75rem",
                  borderRadius: "9999px",
                  backgroundColor: "#250045",
                  color: "#fdd177",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                {policy.badgeLabel}
              </span>
              <span
                style={{
                  fontSize: "0.875rem",
                  color: "#795905",
                  fontWeight: 600,
                }}
              >
                Last Updated: {policy.lastUpdated}
              </span>
            </div>
            <h1 style={{ color: "#250045", margin: "0.25rem 0 0.5rem" }}>
              {policy.title}
            </h1>
            <p className="auth-lead" style={{ color: "#3d1a5e", margin: 0 }}>
              {policy.summary}
            </p>
            <p
              style={{
                fontSize: "0.875rem",
                color: "#5b3b77",
                margin: "0.5rem 0 0",
              }}
            >
              <strong>Legal Entity:</strong> {BUSINESS_INFO.legalEntity} &bull;{" "}
              <strong>Website:</strong>{" "}
              <a
                href={BUSINESS_INFO.websiteUrl}
                style={{ color: "#795905", textDecoration: "underline" }}
              >
                {BUSINESS_INFO.websiteHost}
              </a>
            </p>
          </div>
        </div>

        <nav aria-label="Care and policy sections">
          <ul
            className="thrisus-account-nav__list"
            style={{ gap: "0.5rem", flexWrap: "wrap" }}
          >
            {allPolicies.map((item) => {
              const isCurrent = item.slug === policy.slug;
              return (
                <li key={item.slug}>
                  <Link
                    href={`/policies/${item.slug}`}
                    className="thrisus-account-nav__link"
                    aria-current={isCurrent ? "page" : undefined}
                    style={{
                      minHeight: "44px",
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "0.5rem 0.9rem",
                      borderRadius: "9999px",
                      border: isCurrent
                        ? "1px solid #250045"
                        : "1px solid rgba(121, 89, 5, 0.35)",
                      backgroundColor: isCurrent ? "#250045" : "#fffcf7",
                      color: isCurrent ? "#fdd177" : "#250045",
                      fontWeight: 600,
                    }}
                  >
                    {item.shortLabel}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div
          role="region"
          aria-label="On this page"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
            padding: "0.75rem 1rem",
            backgroundColor: "#fffcf7",
            border: "1px solid rgba(121, 89, 5, 0.22)",
            borderRadius: "0.75rem",
          }}
        >
          <span
            style={{
              fontSize: "0.85rem",
              fontWeight: 700,
              color: "#795905",
              display: "inline-flex",
              alignItems: "center",
              marginRight: "0.25rem",
            }}
          >
            Jump to:
          </span>
          {policy.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              style={{
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                padding: "0.35rem 0.7rem",
                borderRadius: "0.5rem",
                fontSize: "0.85rem",
                color: "#250045",
                backgroundColor: "rgba(253, 209, 119, 0.2)",
                textDecoration: "none",
                fontWeight: 500,
              }}
            >
              {section.heading}
            </a>
          ))}
        </div>

        <div className="thrisus-admin-cards" style={{ gap: "1rem", minWidth: 0, maxWidth: "100%" }}>
          {policy.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="smoke-card"
              style={{
                backgroundColor: "#fffcf7",
                border: "1px solid rgba(121, 89, 5, 0.25)",
                borderLeft: "4px solid #795905",
                color: "#250045",
                minWidth: 0,
                maxWidth: "100%",
              }}
            >
              <h2
                style={{
                  color: "#250045",
                  marginTop: 0,
                  fontSize: "1.125rem",
                }}
              >
                {section.heading}
              </h2>
              <ul
                style={{
                  margin: "0.5rem 0 0",
                  paddingLeft: "1.25rem",
                  display: "grid",
                  gap: "0.55rem",
                  lineHeight: 1.6,
                  color: "#2f1248",
                }}
              >
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>

              {section.table ? (
                <div
                  style={{
                    overflowX: "auto",
                    maxWidth: "100%",
                    marginTop: "0.9rem",
                    borderRadius: "0.5rem",
                    border: "1px solid rgba(121, 89, 5, 0.25)",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: "0.9rem",
                      textAlign: "left",
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          backgroundColor: "#250045",
                          color: "#fdd177",
                        }}
                      >
                        {section.table.headers.map((header) => (
                          <th
                            key={header}
                            scope="col"
                            style={{
                              padding: "0.65rem 0.75rem",
                              fontWeight: 700,
                            }}
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row) => (
                        <tr
                          key={row[0]}
                          style={{
                            borderTop: "1px solid rgba(121, 89, 5, 0.2)",
                            backgroundColor: "#fdf9f2",
                          }}
                        >
                          {row.map((cell, idx) => (
                            <td
                              key={`${row[0]}-${idx}`}
                              style={{
                                padding: "0.65rem 0.75rem",
                                verticalAlign: "top",
                                color: "#250045",
                              }}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          ))}
        </div>

        <section
          className="smoke-card"
          aria-label="Direct Grievance and Support Channels"
          style={{
            backgroundColor: "#250045",
            color: "#fdf9f2",
            border: "1px solid #795905",
          }}
        >
          <h2 style={{ color: "#fdd177", marginTop: 0, fontSize: "1.1rem" }}>
            Need Help or Want to Raise a Grievance?
          </h2>
          <p style={{ margin: "0.35rem 0 0.75rem", lineHeight: 1.6 }}>
            <strong>{BUSINESS_INFO.support.grievanceOfficerName}</strong> (
            {BUSINESS_INFO.support.grievanceOfficerRole}) &bull;{" "}
            {BUSINESS_INFO.support.supportHours}
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
            }}
          >
            <a
              href={BUSINESS_INFO.support.emailHref}
              style={{
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                padding: "0.55rem 1rem",
                borderRadius: "9999px",
                backgroundColor: "#fdd177",
                color: "#250045",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Email: {BUSINESS_INFO.support.email}
            </a>
            <a
              href={BUSINESS_INFO.support.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                padding: "0.55rem 1rem",
                borderRadius: "9999px",
                border: "1px solid #fdd177",
                color: "#fdd177",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              WhatsApp: {BUSINESS_INFO.support.phoneDisplay}
            </a>
            <a
              href={BUSINESS_INFO.support.phoneHref}
              style={{
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                padding: "0.55rem 1rem",
                borderRadius: "9999px",
                border: "1px solid rgba(253, 249, 242, 0.45)",
                color: "#fdf9f2",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Call: {BUSINESS_INFO.support.phoneDisplay}
            </a>
          </div>
        </section>

        <div
          className="thrisus-plp__empty-actions"
          style={{ justifyContent: "flex-start" }}
        >
          <Button href="/collections" variant="primary">
            Browse Collections
          </Button>
          <Button href="/contact" variant="outline">
            Contact &amp; Grievance Support
          </Button>
        </div>
      </div>
    </StorefrontShell>
  );
}
