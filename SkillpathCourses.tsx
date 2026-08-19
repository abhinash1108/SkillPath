// User request: Create a self-contained Framer React/TypeScript component named “Skillpath Courses” that fetches courses and country code via browser GET, validates runtime JSON shapes, manages independent loading/error states with retry, provides search/sort, responsive grid, motion for real cards only, accessibility, and exactly two property controls.
import * as React from "react"
import { addPropertyControls, ControlType, useIsStaticRenderer } from "framer"
import { motion, useReducedMotion } from "framer-motion"

type CountryCode = "IN" | "US"

type Course = {
    courseName: string
    courseCode: string
    description: string
    mainCategory: string
    shortCourse: string
    courseType: string
    pricePaise: number
    priceUsdCents: number
    mangoId: string
    refundable: boolean
}

type CoursesState =
    | { status: "loading" }
    | { status: "error" }
    | { status: "empty" }
    | { status: "success"; data: Course[] }

type CountryState =
    | { status: "loading" }
    | { status: "error" }
    | { status: "success"; code: CountryCode }

type SortOption = "default" | "lowToHigh" | "highToLow"

interface MyComponentProps {
    showRefundableBadge: boolean
    cardRadius: number
    style?: React.CSSProperties
}

const COURSE_API = "https://syncsphere-hiv6.onrender.com/assignment/course-data"
const COUNTRY_API =
    "https://syncsphere-hiv6.onrender.com/assignment/country-code"

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null
}

function isValidCourse(value: unknown): value is Course {
    if (!isObject(value)) return false
    return (
        typeof value.courseName === "string" &&
        typeof value.courseCode === "string" &&
        typeof value.description === "string" &&
        typeof value.mainCategory === "string" &&
        typeof value.shortCourse === "string" &&
        typeof value.courseType === "string" &&
        typeof value.pricePaise === "number" &&
        Number.isFinite(value.pricePaise) &&
        typeof value.priceUsdCents === "number" &&
        Number.isFinite(value.priceUsdCents) &&
        typeof value.mangoId === "string" &&
        typeof value.refundable === "boolean"
    )
}

function parseCoursesPayload(payload: unknown): Course[] | null {
    if (!Array.isArray(payload)) return null
    if (!payload.every(isValidCourse)) return null
    return payload
}

function parseCountryPayload(payload: unknown): CountryCode | null {
    if (!isObject(payload)) return null
    const code = payload.country_code
    if (code === "IN" || code === "US") return code
    return null
}

function formatInr(paise: number): string {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(paise / 100)
}

function formatUsd(cents: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
    }).format(cents / 100)
}

/**
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function SkillpathCourses(props: MyComponentProps) {
    const { showRefundableBadge, cardRadius, style } = props
    const [coursesState, setCoursesState] = React.useState<CoursesState>({
        status: "loading",
    })
    const [countryState, setCountryState] = React.useState<CountryState>({
        status: "loading",
    })
    const [searchTerm, setSearchTerm] = React.useState("")
    const [sortOption, setSortOption] = React.useState<SortOption>("default")
    const [containerWidth, setContainerWidth] = React.useState(1200)
    const containerRef = React.useRef<HTMLDivElement | null>(null)
    const activeControllerRef = React.useRef<AbortController | null>(null)
    const isStaticRenderer = useIsStaticRenderer()
    const reduceMotion = useReducedMotion()

    const safeSetCourses = React.useCallback((next: CoursesState) => {
        React.startTransition(() => setCoursesState(next))
    }, [])

    const safeSetCountry = React.useCallback((next: CountryState) => {
        React.startTransition(() => setCountryState(next))
    }, [])

    const loadData = React.useCallback(() => {
        activeControllerRef.current?.abort()
        const controller = new AbortController()
        activeControllerRef.current = controller

        safeSetCourses({ status: "loading" })
        safeSetCountry({ status: "loading" })

        fetch(COURSE_API, { method: "GET", signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error("course-response-not-ok")
                return response.json()
            })
            .then((json) => {
                const parsed = parseCoursesPayload(json)
                if (!parsed) throw new Error("course-payload-invalid")
                if (parsed.length === 0) {
                    safeSetCourses({ status: "empty" })
                    return
                }
                safeSetCourses({ status: "success", data: parsed })
            })
            .catch(() => {
                if (!controller.signal.aborted)
                    safeSetCourses({ status: "error" })
            })

        fetch(COUNTRY_API, { method: "GET", signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error("country-response-not-ok")
                return response.json()
            })
            .then((json) => {
                const parsed = parseCountryPayload(json)
                if (!parsed) throw new Error("country-payload-invalid")
                safeSetCountry({ status: "success", code: parsed })
            })
            .catch(() => {
                if (!controller.signal.aborted)
                    safeSetCountry({ status: "error" })
            })

        return controller
    }, [safeSetCountry, safeSetCourses])

    React.useEffect(() => {
        const controller = loadData()
        return () => {
            controller.abort()
            activeControllerRef.current = null
        }
    }, [loadData])

    React.useEffect(() => {
        if (typeof window === "undefined") return
        const node = containerRef.current
        if (!node) return

        const observer = new ResizeObserver((entries) => {
            const entry = entries[0]
            if (!entry) return
            React.startTransition(() =>
                setContainerWidth(entry.contentRect.width)
            )
        })
        observer.observe(node)
        return () => observer.disconnect()
    }, [])

    const columnCount = React.useMemo(() => {
        if (containerWidth <= 640) return 1
        if (containerWidth <= 1024) return 2
        return 3
    }, [containerWidth])

    const displayedCourses = React.useMemo(() => {
        if (coursesState.status !== "success") return []

        const needle = searchTerm.trim().toLowerCase()
        const filtered = coursesState.data.filter((course) => {
            if (!needle) return true
            return (
                course.courseName.toLowerCase().includes(needle) ||
                course.mainCategory.toLowerCase().includes(needle)
            )
        })

        if (sortOption === "default") return filtered

        const sorted = [...filtered].sort((a, b) => {
            const countryCode =
                countryState.status === "success" ? countryState.code : null
            // Stable fallback for unknown country: use USD cents for consistent ordering.
            const aPrice = countryCode === "IN" ? a.pricePaise : a.priceUsdCents
            const bPrice = countryCode === "IN" ? b.pricePaise : b.priceUsdCents
            return sortOption === "lowToHigh"
                ? aPrice - bPrice
                : bPrice - aPrice
        })

        return sorted
    }, [coursesState, searchTerm, sortOption, countryState])

    const renderPrice = React.useCallback(
        (course: Course) => {
            const inr = formatInr(course.pricePaise)
            const usd = formatUsd(course.priceUsdCents)
            if (countryState.status === "success") {
                return countryState.code === "IN" ? inr : usd
            }
            return `${inr} · ${usd}`
        },
        [countryState]
    )

    const stateMessage = React.useMemo(() => {
        if (coursesState.status === "loading") return "Loading courses."
        if (coursesState.status === "error") return "Could not load courses."
        if (coursesState.status === "empty")
            return "No courses available right now."
        if (displayedCourses.length === 0)
            return "No courses match your search."
        if (countryState.status === "loading")
            return "Courses loaded. Detecting your currency."
        if (countryState.status === "error")
            return "Courses loaded. Currency detection is unavailable."
        return `${displayedCourses.length} courses available.`
    }, [coursesState, countryState, displayedCourses.length])

    const allowCardMotion = !isStaticRenderer && !reduceMotion
    const allowHoverMotion = allowCardMotion && columnCount > 1

    return (
        <div
            ref={containerRef}
            style={{
                position: "relative",
                width: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                padding: 16,
                boxSizing: "border-box",
                background: "#FAF8F3",
                color: "#111111",
                fontFamily:
                    'Inter, "Satoshi", "SF Pro Text", "SF Pro Display", "Segoe UI", sans-serif',
                ...style,
            }}
        >
            <style>{`
                @keyframes skillpath-shimmer {
                    0% { background-position: -240px 0; }
                    100% { background-position: 240px 0; }
                }
                @media (prefers-reduced-motion: reduce) {
                    .skillpath-skeleton-shimmer {
                        animation: none !important;
                        background-position: 0 0 !important;
                    }
                }
            `}</style>

            <div
                role="status"
                aria-live="polite"
                style={{
                    position: "absolute",
                    width: 1,
                    height: 1,
                    margin: -1,
                    padding: 0,
                    overflow: "hidden",
                    clip: "rect(0 0 0 0)",
                    border: 0,
                }}
            >
                {stateMessage}
            </div>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: columnCount === 1 ? "1fr" : "1fr auto",
                    gap: 12,
                    alignItems: "center",
                    background: "#FFFFFF",
                    border: "1px solid #E8ECF5",
                    borderRadius: 10,
                    padding: 12,
                    boxShadow: "0 4px 12px rgba(12, 26, 75, 0.06)",
                }}
            >
                <label
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        minWidth: 0,
                    }}
                >
                    <span style={{ fontSize: 12, color: "#444E63" }}>
                        Search courses
                    </span>
                    <input
                        type="search"
                        aria-label="Search courses by name or category"
                        value={searchTerm}
                        onChange={(event) =>
                            React.startTransition(() =>
                                setSearchTerm(event.target.value)
                            )
                        }
                        placeholder="Search by name or category"
                        style={{
                            width: "100%",
                            minWidth: 0,
                            border: "1px solid #CFD8EA",
                            borderRadius: 8,
                            padding: "10px 12px",
                            fontSize: 14,
                            color: "#111111",
                            outlineColor: "#1A56FF",
                            background: "#FFFFFF",
                        }}
                    />
                </label>

                <label
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        minWidth: columnCount === 1 ? 0 : 220,
                    }}
                >
                    <span style={{ fontSize: 12, color: "#444E63" }}>Sort</span>
                    <select
                        aria-label="Sort courses"
                        value={sortOption}
                        onChange={(event) =>
                            React.startTransition(() =>
                                setSortOption(event.target.value as SortOption)
                            )
                        }
                        style={{
                            border: "1px solid #CFD8EA",
                            borderRadius: 8,
                            padding: "10px 12px",
                            fontSize: 14,
                            color: "#111111",
                            outlineColor: "#1A56FF",
                            background: "#FFFFFF",
                        }}
                    >
                        <option value="default">Default</option>
                        <option value="lowToHigh">Price: Low to High</option>
                        <option value="highToLow">Price: High to Low</option>
                    </select>
                </label>
            </div>

            {coursesState.status === "error" && (
                <div
                    style={{
                        background: "#FFFFFF",
                        border: "1px solid #E8ECF5",
                        borderRadius: cardRadius,
                        padding: 16,
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                    }}
                >
                    <p style={{ margin: 0, fontSize: 15 }}>
                        We couldn’t load courses right now. Please try again.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            const controller = loadData()
                            void controller
                        }}
                        style={{
                            alignSelf: "flex-start",
                            border: "1px solid #1A56FF",
                            background: "#1A56FF",
                            color: "#FFFFFF",
                            borderRadius: 8,
                            padding: "10px 14px",
                            fontSize: 14,
                            fontWeight: 600,
                            cursor: "pointer",
                            outlineColor: "#1A56FF",
                        }}
                    >
                        Retry
                    </button>
                </div>
            )}

            {coursesState.status === "loading" && (
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                        gap: 14,
                        width: "100%",
                    }}
                >
                    {Array.from({ length: 6 }).map((_, index) => (
                        <div
                            key={`skeleton-${index}`}
                            aria-hidden="true"
                            style={{
                                background: "#FFFFFF",
                                border: "1px solid #E8ECF5",
                                borderRadius: cardRadius,
                                minHeight: 188,
                                padding: 14,
                                display: "flex",
                                flexDirection: "column",
                                gap: 10,
                            }}
                        >
                            <div
                                className="skillpath-skeleton-shimmer"
                                style={{
                                    height: 12,
                                    width: "40%",
                                    borderRadius: 999,
                                    background:
                                        "linear-gradient(90deg, #EEF2FA 20%, #F8FAFF 50%, #EEF2FA 80%)",
                                    backgroundSize: "240px 100%",
                                    animation:
                                        "skillpath-shimmer 1.6s ease-in-out infinite",
                                }}
                            />
                            <div
                                className="skillpath-skeleton-shimmer"
                                style={{
                                    height: 18,
                                    width: "78%",
                                    borderRadius: 8,
                                    background:
                                        "linear-gradient(90deg, #EEF2FA 20%, #F8FAFF 50%, #EEF2FA 80%)",
                                    backgroundSize: "240px 100%",
                                    animation:
                                        "skillpath-shimmer 1.6s ease-in-out infinite",
                                }}
                            />
                            <div
                                className="skillpath-skeleton-shimmer"
                                style={{
                                    height: 56,
                                    borderRadius: 8,
                                    background:
                                        "linear-gradient(90deg, #EEF2FA 20%, #F8FAFF 50%, #EEF2FA 80%)",
                                    backgroundSize: "240px 100%",
                                    animation:
                                        "skillpath-shimmer 1.6s ease-in-out infinite",
                                }}
                            />
                            <div
                                className="skillpath-skeleton-shimmer"
                                style={{
                                    marginTop: "auto",
                                    height: 18,
                                    width: "34%",
                                    borderRadius: 8,
                                    background:
                                        "linear-gradient(90deg, #EEF2FA 20%, #F8FAFF 50%, #EEF2FA 80%)",
                                    backgroundSize: "240px 100%",
                                    animation:
                                        "skillpath-shimmer 1.6s ease-in-out infinite",
                                }}
                            />
                        </div>
                    ))}
                </div>
            )}

            {coursesState.status === "empty" && (
                <div
                    style={{
                        background: "#FFFFFF",
                        border: "1px solid #E8ECF5",
                        borderRadius: cardRadius,
                        padding: 18,
                        fontSize: 15,
                    }}
                >
                    No courses available right now.
                </div>
            )}

            {coursesState.status === "success" &&
                displayedCourses.length === 0 && (
                    <div
                        style={{
                            background: "#FFFFFF",
                            border: "1px solid #E8ECF5",
                            borderRadius: cardRadius,
                            padding: 18,
                            fontSize: 15,
                        }}
                    >
                        No courses match your search.
                    </div>
                )}

            {coursesState.status === "success" &&
                displayedCourses.length > 0 && (
                    <>
                        {countryState.status === "error" && (
                            <p
                                style={{
                                    margin: 0,
                                    fontSize: 12,
                                    color: "#5C6578",
                                }}
                            >
                                Detected currency is unavailable. Showing both
                                prices.
                            </p>
                        )}
                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
                                gap: 14,
                                width: "100%",
                                overflowX: "hidden",
                            }}
                        >
                            {displayedCourses.map((course, index) => (
                                <motion.article
                                    key={course.mangoId}
                                    initial={
                                        allowCardMotion
                                            ? { opacity: 0, y: 10 }
                                            : false
                                    }
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={
                                        allowCardMotion
                                            ? { once: true, amount: 0.15 }
                                            : undefined
                                    }
                                    transition={{
                                        duration: 0.28,
                                        delay: allowCardMotion
                                            ? index * 0.05
                                            : 0,
                                    }}
                                    whileHover={
                                        allowHoverMotion
                                            ? {
                                                  y: -3,
                                                  scale: 1.01,
                                                  boxShadow:
                                                      "0 10px 28px rgba(12, 26, 75, 0.14)",
                                              }
                                            : undefined
                                    }
                                    style={{
                                        background: "#FFFFFF",
                                        border: "1px solid #E8ECF5",
                                        borderRadius: cardRadius,
                                        minHeight: 188,
                                        padding: 14,
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 10,
                                        boxShadow:
                                            "0 4px 12px rgba(12, 26, 75, 0.06)",
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: 12,
                                            letterSpacing: "0.02em",
                                            textTransform: "uppercase",
                                            color: "#3F4D67",
                                            minWidth: "max-content",
                                        }}
                                    >
                                        {course.mainCategory}
                                    </div>
                                    <h3
                                        style={{
                                            margin: 0,
                                            fontSize: 19,
                                            lineHeight: 1.2,
                                            color: "#111111",
                                        }}
                                    >
                                        {course.courseName}
                                    </h3>
                                    <p
                                        style={{
                                            margin: 0,
                                            fontSize: 14,
                                            lineHeight: 1.45,
                                            color: "#2E3647",
                                            display: "-webkit-box",
                                            WebkitLineClamp: 2,
                                            WebkitBoxOrient: "vertical",
                                            overflow: "hidden",
                                            minHeight: 40,
                                        }}
                                    >
                                        {course.description}
                                    </p>
                                    <div
                                        style={{
                                            marginTop: "auto",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: 8,
                                        }}
                                    >
                                        <span
                                            style={{
                                                color: "#0F49E8",
                                                fontWeight: 700,
                                                fontSize: 18,
                                                fontVariantNumeric:
                                                    "tabular-nums",
                                            }}
                                        >
                                            {renderPrice(course)}
                                        </span>
                                        {showRefundableBadge &&
                                            course.refundable && (
                                                <span
                                                    style={{
                                                        borderRadius: 999,
                                                        border: "1px solid #C8D8FF",
                                                        background: "#EDF3FF",
                                                        color: "#1B3E94",
                                                        padding: "4px 8px",
                                                        fontSize: 12,
                                                        fontWeight: 600,
                                                        minWidth: "max-content",
                                                    }}
                                                >
                                                    Refundable
                                                </span>
                                            )}
                                    </div>
                                </motion.article>
                            ))}
                        </div>
                    </>
                )}
        </div>
    )
}

addPropertyControls(SkillpathCourses, {
    showRefundableBadge: {
        type: ControlType.Boolean,
        title: "Refundable",
        defaultValue: true,
        enabledTitle: "Show",
        disabledTitle: "Hide",
    },
    cardRadius: {
        type: ControlType.Number,
        title: "Card Radius",
        defaultValue: 12,
        min: 0,
        max: 32,
        step: 1,
    },
})
