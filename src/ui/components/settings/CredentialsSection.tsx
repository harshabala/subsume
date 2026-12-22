import { ExternalLink, KeyField, type SectionProps } from './fields';

export function CredentialsSection({ prefs, set }: SectionProps) {
  return (
    <div className="form">
      <KeyField
        label="TMDb"
        value={prefs.tmdbApiKey}
        onChange={(key) => set('tmdbApiKey', key)}
      >
        Posters, casts, and the full film and series catalogue. Free at{' '}
        <ExternalLink href="https://www.themoviedb.org/settings/api">themoviedb.org</ExternalLink>.
      </KeyField>
      <KeyField
        label="OMDb (optional)"
        value={prefs.omdbApiKey}
        onChange={(key) => set('omdbApiKey', key)}
      >
        IMDb and Rotten Tomatoes ratings. Get a key at{' '}
        <ExternalLink href="https://www.omdbapi.com/apikey.aspx">omdbapi.com</ExternalLink>.
      </KeyField>
      <KeyField
        label="Google Books (optional)"
        value={prefs.googleBooksApiKey}
        onChange={(key) => set('googleBooksApiKey', key)}
      >
        More covers, descriptions, and recent books. Create a key in{' '}
        <ExternalLink href="https://console.cloud.google.com/apis/library/books.googleapis.com">
          Google Cloud
        </ExternalLink>
        .
      </KeyField>
    </div>
  );
}
