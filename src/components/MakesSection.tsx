/**
 * "We detail every make" — trust + long-tail keywords ("Tesla detailing Seattle",
 * "BMW interior detailing"…). Text only: brand names, no logos.
 */
const GROUPS: { title: string; makes: string[]; note: string }[] = [
  {
    title: 'Electric vehicles',
    makes: ['Tesla Model 3', 'Tesla Model Y', 'Rivian', 'Lucid', 'Polestar', 'Ioniq 5', 'Mustang Mach-E'],
    note: 'Gentle, low-water methods around charge ports, sensors and camera arrays.',
  },
  {
    title: 'Luxury & European',
    makes: ['BMW', 'Mercedes-Benz', 'Audi', 'Porsche', 'Lexus', 'Volvo', 'Land Rover', 'Genesis'],
    note: 'pH-balanced leather care and soft-paint safe hand washing.',
  },
  {
    title: 'Daily drivers, SUVs & trucks',
    makes: ['Toyota', 'Honda', 'Subaru', 'Ford F-150', 'Jeep', 'Chevrolet', 'Kia', 'Hyundai', 'Mazda'],
    note: 'Family SUVs and work trucks get extra time on carpets, cargo areas and wheel wells.',
  },
];

export default function MakesSection() {
  return (
    <section aria-labelledby="makes-title" style={{ padding: '64px 16px', background: '#fff' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <p style={{ textAlign: 'center', color: '#047857', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', fontSize: '0.8rem', marginBottom: 8 }}>
          Every make & model
        </p>
        <h2 id="makes-title" style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', textAlign: 'center', marginBottom: 12 }}>
          Mobile car detailing for every vehicle in Seattle
        </h2>
        <p style={{ textAlign: 'center', color: '#64748B', maxWidth: 720, margin: '0 auto 32px', lineHeight: 1.6 }}>
          From a Tesla in a South Lake Union garage to a family SUV in Sammamish or a work truck in Kent — same careful process, priced by vehicle size.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          {GROUPS.map((g) => (
            <div key={g.title} style={{ border: '1px solid #E2E8F0', borderRadius: 16, padding: 20 }}>
              <h3 style={{ fontSize: '1.05rem', marginBottom: 10 }}>{g.title}</h3>
              <ul style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 6, padding: 0, marginBottom: 12 }}>
                {g.makes.map((m) => (
                  <li key={m} style={{ padding: '4px 10px', borderRadius: 999, background: '#F1F5F9', fontSize: '0.85rem', color: '#334155' }}>{m}</li>
                ))}
              </ul>
              <p style={{ fontSize: '0.88rem', color: '#64748B', lineHeight: 1.55 }}>{g.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
