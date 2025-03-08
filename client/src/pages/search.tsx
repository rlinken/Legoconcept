import { UnifiedSearch } from '../components/search/unified-search';

export default function SearchPage() {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Search LEGO Sets</h1>
      <p className="mb-6 text-muted-foreground">
        Search for LEGO sets by name, theme, or set number to find current market values and collect them.
      </p>
      <UnifiedSearch variant="fullpage" />
    </div>
  );
}