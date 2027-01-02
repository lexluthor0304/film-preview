import Image from "next/image";

function Frame({ name }) {
  return <Image src={`/film/${name}.webp`} width={720} height={480} alt="" unoptimized priority />;
}

// Real negatives on a light table, and a phone that shows one of them as a photo:
// what this site is for, before anything has been read. Measured in millimetres
// of 35mm film, see .film in globals.css.
export default function FilmOnLight() {
  return (
    <div className="film" aria-hidden="true">
      <div className="film__strip">
        <Frame name="road-negative" />
        <Frame name="road-negative" />
        <Frame name="taxi-negative" />
      </div>
      <div className="film__phone">
        <Frame name="taxi-positive" />
      </div>
    </div>
  );
}
