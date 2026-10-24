import { ListingBrowser } from '../../components/listings/ListingBrowser.jsx';
export function SearchPage() {
  return (
    <section className="search-page">
      <p className="eyebrow">FIND YOUR NEXT CHAPTER</p>
      <h1>Places to make yourself at home</h1>
      <ListingBrowser results />
    </section>
  );
}
