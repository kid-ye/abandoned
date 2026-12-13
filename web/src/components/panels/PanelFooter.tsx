export default function PanelFooter() {
  return (
    <footer className="mx-6 mt-4 mb-6 border-t border-outline pt-4 text-fg2 t-body-sm">
      <p className="mb-1.5">Most of these places are private, unstable or both. Look from a distance and don&apos;t trespass.</p>
      <p>
        Data © <a className="text-primary hover:underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL),{' '}
        <a className="text-primary hover:underline" href="https://www.wikidata.org">Wikidata</a> (CC0) and{' '}
        <a className="text-primary hover:underline" href="https://www.geonames.org">GeoNames</a> (CC BY 4.0).
      </p>
    </footer>
  );
}
