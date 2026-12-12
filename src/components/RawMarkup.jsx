export default function RawMarkup({ markup }) {
  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}
