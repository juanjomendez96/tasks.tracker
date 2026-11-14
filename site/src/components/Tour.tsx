import { TOUR } from "../content";

/** The feature tour: eight stops, each a screenshot, a few lines and a link to its guide. */
export function Tour() {
  return (
    <section id="tour" className="section" aria-labelledby="tour-h">
      <div className="container">
        <h2 id="tour-h">Feature tour</h2>
        <p className="lead">Screenshots of the demo project Meridian, with invented names. Each stop links to its guide.</p>
        <div className="tour">
          {TOUR.map((stop) => (
            <article key={stop.title} className="stop" data-phone={stop.title === "Phones" || undefined}>
              <figure className="frame">
                <img
                  src={stop.picture.src}
                  width={stop.picture.width}
                  height={stop.picture.height}
                  alt={stop.alt}
                  loading="lazy"
                  decoding="async"
                />
              </figure>
              <div className="stop-text">
                <h3>{stop.title}</h3>
                <p>{stop.text}</p>
                <a className="more" href={stop.guide}>
                  Read the {stop.title.toLowerCase()} guide
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
