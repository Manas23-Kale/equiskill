"use client";

/**
 * Opens the employer's own website in a new tab. Shows the site's name, so people know where they are
 * going. With an id, the server counts that this candidate opened it.
 */
export function CourseLink({ url, title, id }: { url: string; title: string; id?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="link break-words"
      aria-label={`Open course on ${new URL(url).hostname}: ${title} (opens in a new tab)`}
      onClick={() => id && navigator.sendBeacon(`/api/courses/${id}/open`)}
    >
      Open course on {new URL(url).hostname}
    </a>
  );
}
