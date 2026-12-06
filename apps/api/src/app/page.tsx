import Image from 'next/image';
import { connection } from 'next/server';
import { apkDownloadState, currentApk } from '@/features/landing/apk';
import styles from './page.module.css';

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v12" />
      <path d="m6 10 6 6 6-6" />
      <path d="M4 20h16" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      aria-hidden="true"
      width="40"
      height="40"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  );
}

function DownloadButton({
  available,
  wide,
  label = 'Download for Android',
}: {
  available: boolean;
  wide?: boolean;
  label?: string;
}) {
  if (!available) {
    return (
      <span
        className={`${styles.button} ${styles.buttonOff} ${wide ? styles.buttonWide : ''}`}
        aria-disabled="true"
      >
        New download coming soon
      </span>
    );
  }
  return (
    <a className={`${styles.button} ${wide ? styles.buttonWide : ''}`} href="/download">
      <DownloadIcon />
      {label}
    </a>
  );
}

const features = [
  {
    tone: 'red',
    tag: 'Alerts',
    title: 'One slide reaches the whole school',
    text: 'The health office picks fire, earthquake or medical, and slides to send. Every phone gets a notification and a red banner, and updates follow as things change.',
  },
  {
    tone: 'green',
    tag: 'I Am Safe',
    title: 'Every student counted, live',
    text: 'Students tap I Am Safe or I Need Help. Advisers watch their class fill in, and anyone who hasn’t answered turns Overdue on their own.',
  },
  {
    tone: 'red',
    tag: 'Ring',
    title: 'Find the one who didn’t answer',
    text: 'An adviser flags a student Missing, then rings their phone loudly until someone taps I HEAR IT. Found students are marked with a note.',
  },
  {
    tone: 'neutral',
    tag: 'Map',
    title: 'Your school, your way out',
    text: 'The school draws its own floor plan. Each student sees a suggested route to the assembly point, floor by floor, never by elevator.',
  },
  {
    tone: 'blue',
    tag: 'Drills',
    title: 'Practice in blue, never red',
    text: 'Class and school drills look nothing like a real alert. Each one ends with a report: how long it took, which floors were slowest, who arrived late.',
  },
  {
    tone: 'neutral',
    tag: 'Hotlines and hazards',
    title: 'Help is one tap away',
    text: 'National and school hotlines are one tap to call. Students and advisers report hazards like a broken railing, and the health office reviews each one.',
  },
] as const;

const research = [
  {
    kind: 'Paper',
    title: 'Research paper',
    text: 'The full study: the problem, how SEMBLEE was built, and what the tests found.',
    cta: 'Read the paper',
    href: 'https://docs.google.com/document/d/16LuKrNwY1UzVIsAl8zbK7LHArA7K3kTk/edit?usp=sharing',
  },
  {
    kind: 'Summary',
    title: 'Extended abstract',
    text: 'The short version of the research, in a few pages.',
    cta: 'Read the abstract',
    href: 'https://docs.google.com/document/d/1x-lO8Tcwy2ENctA0Sf3xHG34CXYynUJa/edit?usp=sharing',
  },
  {
    kind: 'Video',
    title: 'Ad video',
    text: 'See SEMBLEE in action.',
    cta: 'Watch the video',
    href: 'https://drive.google.com/file/d/19cOCW6QuKZ5jiz8lTtUDdeEO7g9gYBdJ/view?usp=sharing',
  },
] as const;

function ExternalIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

export default async function Home() {
  await connection();
  const available = apkDownloadState(new Date(), currentApk) === 'available';

  return (
    <>
      <header className={styles.nav}>
        <a className={styles.brand} href="#top" aria-label="SEMBLEE home">
          <Image
            src="/semblee-icon.png"
            alt=""
            width={36}
            height={36}
            className={styles.logo}
            priority
          />
          <span>SEMBLEE</span>
        </a>
        <nav className={styles.links} aria-label="Sections">
          <a href="#features">Features</a>
          <a href="#research">Research</a>
          <a href="#privacy">Privacy</a>
          <a href="#install">Install</a>
        </nav>
        {available ? (
          <a className={styles.navButton} href="/download">
            Download
          </a>
        ) : null}
      </header>

      <main id="top">
        <section className={styles.hero}>
          <div className={styles.rings} aria-hidden="true" />
          <div className={styles.heroInner}>
            <div className={styles.heroText}>
              <h1 className={styles.headline}>
                Smart alerts.
                <br />
                Safe campuses.
              </h1>
              <p className={styles.lead}>
                Real-time emergency alerts and student headcounts for schools. When something
                happens, SEMBLEE shows who is safe, who hasn’t answered and who needs help, class by
                class.
              </p>
              <DownloadButton available={available} />
              <p className={styles.meta}>
                {available
                  ? `Version ${currentApk.version} · ${currentApk.sizeMb} MB · Android only`
                  : 'Android only · ask your school’s health office for the app'}
              </p>
            </div>

            <div
              className={styles.phone}
              aria-label="Preview of the SEMBLEE app during a test alert"
              role="img"
            >
              <div className={styles.screen}>
                <div className={styles.alertBanner}>
                  <strong>TEST · EARTHQUAKE</strong>
                  <span>Duck, cover, and hold. Wait for your teacher.</span>
                </div>
                <div className={styles.safeButton}>I AM SAFE</div>
                <div className={styles.helpButton}>I NEED HELP</div>
                <div className={styles.rosterTitle}>Your class</div>
                <div className={styles.rosterRow}>
                  <span>Student A</span>
                  <span className={`${styles.chip} ${styles.chipSafe}`}>SAFE</span>
                </div>
                <div className={styles.rosterRow}>
                  <span>Student B</span>
                  <span className={`${styles.chip} ${styles.chipOverdue}`}>OVERDUE</span>
                </div>
                <div className={styles.rosterRow}>
                  <span>Student C</span>
                  <span className={`${styles.chip} ${styles.chipMissing}`}>MISSING</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} id="download" aria-labelledby="download-title">
          <h2 className={styles.sectionTitle} id="download-title">
            Get SEMBLEE
          </h2>
          <div className={styles.platforms}>
            <div className={styles.platform}>
              <PhoneIcon />
              <h3>Android</h3>
              <p>For students, advisers and the health office.</p>
              <DownloadButton available={available} wide label="Download APK" />
            </div>
            <div className={`${styles.platform} ${styles.platformLater}`}>
              <PhoneIcon />
              <h3>iPhone</h3>
              <p className={styles.confession}>
                Planned for when any of us researchers can afford a Mac that we can use for Xcode.
                We tried our best, but the $99 a year subscription for Apple Developer is also
                really expensive, okay!?
              </p>
              <p className={styles.confession}>
                Pretend this card says “Coming soon” for formality.
              </p>
              <span
                className={`${styles.button} ${styles.buttonOff} ${styles.buttonWide}`}
                aria-disabled="true"
              >
                Coming later
              </span>
            </div>
          </div>
        </section>

        <section className={styles.section} id="install" aria-labelledby="install-title">
          <h2 className={styles.sectionTitle} id="install-title">
            How to install
          </h2>
          <ol className={styles.steps}>
            <li>
              <span className={styles.stepNumber}>1</span>
              <div>
                <h3>Download the file</h3>
                <p>
                  Tap Download for Android on your phone. The file is about {currentApk.sizeMb} MB,
                  so Wi-Fi helps.
                </p>
              </div>
            </li>
            <li>
              <span className={styles.stepNumber}>2</span>
              <div>
                <h3>Allow the install</h3>
                <p>
                  When Android asks, allow your browser to install unknown apps. SEMBLEE isn’t on
                  the Play Store yet.
                </p>
              </div>
            </li>
            <li>
              <span className={styles.stepNumber}>3</span>
              <div>
                <h3>Sign in</h3>
                <p>
                  Open SEMBLEE and sign in with the username your school gave you. There is no
                  public sign-up.
                </p>
              </div>
            </li>
          </ol>
        </section>

        <section className={styles.section} id="features" aria-labelledby="features-title">
          <h2 className={styles.sectionTitle} id="features-title">
            Built for the minutes that matter
          </h2>
          <div className={styles.features}>
            {features.map((f) => (
              <article key={f.tag} className={`${styles.feature} ${styles[`tone_${f.tone}`]}`}>
                <span className={styles.tag}>{f.tag}</span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section} id="research" aria-labelledby="research-title">
          <h2 className={styles.sectionTitle} id="research-title">
            The research behind it
          </h2>
          <div className={styles.research}>
            {research.map((r) => (
              <article key={r.title} className={styles.researchCard}>
                <span className={styles.tag}>{r.kind}</span>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
                <a
                  className={`${styles.button} ${styles.buttonWide} ${styles.buttonInk}`}
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {r.cta}
                  <ExternalIcon />
                  <span className={styles.srOnly}> (opens in a new tab)</span>
                </a>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.privacy} id="privacy" aria-labelledby="privacy-title">
          <div className={styles.privacyInner}>
            <h2 className={styles.sectionTitle} id="privacy-title">
              Made for minors’ privacy
            </h2>
            <ul className={styles.privacyList}>
              <li>No birthdate, address, student photos or GPS tracking.</li>
              <li>Location is shared only during an alert, and deleted 24 hours after it ends.</li>
              <li>
                Medical notes are seen by the health office only during an alert, and every view is
                logged.
              </li>
              <li>
                Teachers see details only for their own class. Each school’s data stays sealed off.
              </li>
              <li>Built with the Data Privacy Act of 2012 (RA 10173) in mind.</li>
            </ul>
            <p className={styles.note}>
              Notifications usually arrive in seconds but can be delayed by battery saver, silent
              mode or Do Not Disturb. That’s why roll call, Missing and Ring are there too.
            </p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.brand}>
          <Image src="/semblee-icon.png" alt="" width={32} height={32} className={styles.logo} />
          <span>SEMBLEE</span>
        </div>
        <p>Smart alerts. Safe campuses.</p>
        <p className={styles.footerMuted}>
          A Grade 12 STEM research project · Piloting at Taguig Science High School
        </p>
        <a
          className={styles.secret}
          href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
          target="_blank"
          rel="noopener noreferrer"
        >
          psst… you scrolled all the way down. Tap here.
        </a>
      </footer>
    </>
  );
}
