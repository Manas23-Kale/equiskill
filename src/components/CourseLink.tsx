/** Opens the employer's own website in a new tab. Shows the site's name, so people know where they are going. */
export function CourseLink({ url, title }: { url: string; title: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="link break-words" aria-label={`Open course on ${new URL(url).hostname}: ${title} (opens in a new tab)`}>
      Open course on {new URL(url).hostname}
    </a>
  );
}
