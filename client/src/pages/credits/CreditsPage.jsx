import { Link } from 'react-router';
import { Camera } from 'lucide-react';
import credits from '../../../../CREDITS.md?raw';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
const [intro, ...entries] = credits.trim().split('\n## ');
function CreditText({ text }) {
  return text.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\))/g).map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    return link ? (
      <a className="text-link" key={index} href={link[2]}>
        {link[1]}
      </a>
    ) : (
      part
    );
  });
}
export function CreditsPage() {
  return (
    <PageContainer>
      <Link className="text-link" to="/">
        ← Back to explore
      </Link>
      <PageHeader
        title="Property photography credits"
        eyebrow={
          <>
            <Camera size={20} aria-hidden="true" /> THE PEOPLE BEHIND THE PHOTOS
          </>
        }
        subtitle={intro.split('\n\n').slice(1).join('\n\n')}
      />
      <div className="credits-list">
        {entries.map((entry) => {
          const [file, ...lines] = entry.split('\n');
          const text = lines.join('\n').trim();
          const title = text.match(/^“([^”]+)”/)?.[1] ?? file;
          return (
            <Card as="article" key={file}>
              <Stack>
                <h2>{title}</h2>
                <p>
                  <CreditText text={text} />
                </p>
                <p className="credit-file">{file}</p>
              </Stack>
            </Card>
          );
        })}
      </div>
    </PageContainer>
  );
}
