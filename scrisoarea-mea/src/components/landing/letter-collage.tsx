/** Decorative, fictional handwriting; never reuses a child's original letter. */
export function LetterCollage() {
    return (
        <figure className="relative mx-auto w-full max-w-[31rem] lg:ml-auto">
            <svg viewBox="0 0 540 407" aria-hidden="true" className="block h-auto w-full">
                <defs>
                    <pattern id="vph-paper-fibers" width="12" height="13" patternUnits="userSpaceOnUse">
                        <path d="M1 2h2m4 8h3m-7 2h1" stroke="#8f775b" strokeOpacity=".12" strokeWidth=".55" />
                    </pattern>
                    <filter id="vph-paper-soft-shadow" x="-.24" y="-.23" width="1.48" height="1.56" colorInterpolationFilters="sRGB">
                        <feDropShadow dx="0" dy="13" stdDeviation="11" floodColor="#543320" floodOpacity=".23" />
                        <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#543320" floodOpacity=".12" />
                    </filter>
                </defs>
                <ellipse cx="288" cy="218" rx="211" ry="155" fill="#eedfce" fillOpacity=".56" />
                <g transform="translate(49 105) rotate(-13 110 126)">
                    <g filter="url(#vph-paper-soft-shadow)">
                        <rect x="3" y="3" width="220" height="246" rx="3" fill="#fffdf7" stroke="#e4d7c6" />
                        <rect x="18" y="19" width="190" height="190" rx="2" fill="#f3e8d6" />
                        <rect x="18" y="19" width="190" height="190" fill="url(#vph-paper-fibers)" />
                    </g>
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m75 120 33-37 45 39m-70-8v48l61 1 1-49m-38 48 1-25 16 1v25m-32-37 12 .5-.4 11-12-.2zm37-1 10 1v11l-10-1z" stroke="#885740" strokeWidth="2.7" />
                        <path d="M41 83c-12-10-8-16-3-15 3 0 5 3 6 6 4-5 9-5 10 0 0 4-6 10-13 15m121 79 25 2m-30 6 18 2m-124-5 17 2" stroke="#ad795b" strokeWidth="2.2" />
                    </g>
                    <text x="114" y="231" textAnchor="middle" fill="#7b5140" fontFamily="Georgia, serif" fontStyle="italic" fontSize="13">un desen, o dorință</text>
                </g>
                <g transform="translate(317 83) rotate(13 87 108)">
                    <g filter="url(#vph-paper-soft-shadow)">
                        <rect width="175" height="229" rx="3" fill="#fbf8ef" stroke="#e0cfb7" />
                        <rect x="13" y="14" width="149" height="182" rx="2" fill="#e8ecdf" />
                        <rect x="13" y="14" width="149" height="182" fill="url(#vph-paper-fibers)" />
                    </g>
                    <g fill="none" stroke="#69795d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m40 133 105-3m-104 10 84-3m-84 10 91-1m-89 10 52-2" opacity=".58" />
                        <path d="M79 105c-32-25-24-41-12-40 8 0 11 8 14 13 7-11 17-11 21-4 5 11-9 24-23 31Z" />
                        <path d="m108 60 17-11m-16 29 21-3m-70-24-9-9m4 19-16-5" opacity=".65" />
                    </g>
                    <text x="87" y="214" textAnchor="middle" fill="#4a5542" fontFamily="Georgia, serif" fontStyle="italic" fontSize="12">scris de mână</text>
                </g>
                <g transform="translate(145 48) rotate(-5 128 147)">
                    <g filter="url(#vph-paper-soft-shadow)">
                        <rect x="0" y="0" width="255" height="288" rx="4" fill="#fffaf0" stroke="#ddd0ba" />
                        <rect x="14" y="15" width="227" height="226" rx="2" fill="#f9edda" />
                        <rect x="14" y="15" width="227" height="226" fill="url(#vph-paper-fibers)" />
                        <path d="M27 86h197m-197 26h197m-197 26h197m-197 26h197m-197 26h197m-197 26h197" stroke="#b09a80" strokeOpacity=".22" />
                        <path d="M45 73v144" stroke="#b9816e" strokeOpacity=".31" />
                    </g>
                    <g fill="#703b30" fontFamily="'Segoe Print','Bradley Hand',Georgia,serif" fontStyle="italic">
                        <text x="56" y="76" fontSize="26" transform="rotate(-3 56 76)">Dragă Moșule,</text>
                        <text x="58" y="107" fontSize="16" transform="rotate(1 58 107)">Anul acesta mi-aș dori</text>
                        <text x="57" y="133" fontSize="16" transform="rotate(-2 57 133)">un set de creioane.</text>
                        <text x="58" y="164" fontSize="15" transform="rotate(1 58 164)">Să desenez câte ceva</text>
                        <text x="61" y="187" fontSize="15" transform="rotate(-2 61 187)">în fiecare zi.</text>
                        <text x="129" y="269" textAnchor="middle" fontFamily="Georgia,serif" fontSize="13">O dorință pusă pe hârtie</text>
                    </g>
                    <g fill="none" stroke="#a95741" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M191 202c-14-12-6-21 0-13 6-7 14-4 10 2-2 4-6 8-10 11Z" />
                        <path d="m204 151 4-12 8 9-12 3 5-10 4 11Z" stroke="#9e744f" opacity=".8" />
                    </g>
                </g>
                <path d="M55 108v-25m-13 12 26 1m420 225 13-1m-7-7v15" fill="none" stroke="#98684c" strokeOpacity=".66" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <figcaption className="-mt-2 text-center text-xs tracking-wide text-muted-foreground">
                Ilustrație inspirată de scrisori scrise de mână
            </figcaption>
        </figure>
    )
}
