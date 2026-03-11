import CampusMap from './CampusMap'
import type { LiveRouteState } from '../types'

interface LiveNavigatorProps {
  snapshot: LiveRouteState
}

function LiveNavigator({ snapshot }: LiveNavigatorProps) {
  const meetings = [snapshot.currentMeeting, snapshot.nextMeeting]
    .filter((meeting): meeting is NonNullable<typeof meeting> => meeting !== null)
    .filter((meeting, index, collection) => collection.findIndex((candidate) => candidate.id === meeting.id) === index)

  const segments = snapshot.segment ? [snapshot.segment] : []
  const focusedMeetingId = snapshot.nextMeeting?.id ?? snapshot.currentMeeting?.id ?? null
  const walkValue = snapshot.segment ? `${snapshot.segment.durationMinutes} min` : 'Stand by'
  const destinationValue = snapshot.nextMeeting?.buildingRef ?? snapshot.nextMeeting?.buildingName ?? 'None'

  return (
    <div className="live-grid">
      <CampusMap
        currentBuildingId={snapshot.currentBuildingId}
        focusedMeetingId={focusedMeetingId}
        highlightedSegmentIds={snapshot.segment ? [snapshot.segment.id] : []}
        meetings={meetings}
        segments={segments}
        subtitle={snapshot.message}
        title="Live route focus"
      />

      <section className="panel live-detail-panel">
        <p className="status-pill">{snapshot.badge}</p>
        <h2 className="live-heading">{snapshot.title}</h2>
        <p className="live-copy">{snapshot.message}</p>

        <div className="live-metrics">
          <Metric label="Reference day" value={snapshot.referenceDay} />
          <Metric label="Next building" value={destinationValue} />
          <Metric label="Walk time" value={walkValue} />
        </div>

        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${snapshot.progress * 100}%` }} />
        </div>

        <div className="live-list">
          <RouteRow
            label="Now"
            title={snapshot.currentMeeting?.title ?? 'No active class'}
            meta={snapshot.currentMeeting ? `${snapshot.currentMeeting.buildingRef ?? snapshot.currentMeeting.buildingName} · ends ${snapshot.currentMeeting.endLabel}` : 'Waiting for the next class window'}
          />
          <RouteRow
            label="Next"
            title={snapshot.nextMeeting?.title ?? 'Nothing else scheduled'}
            meta={snapshot.nextMeeting ? `${snapshot.nextMeeting.buildingRef ?? snapshot.nextMeeting.buildingName} · starts ${snapshot.nextMeeting.startLabel}` : 'Switch to Week to inspect the rest of the schedule'}
          />
        </div>
      </section>
    </div>
  )
}

interface MetricProps {
  label: string
  value: string
}

function Metric({ label, value }: MetricProps) {
  return (
    <div className="live-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

interface RouteRowProps {
  label: string
  meta: string
  title: string
}

function RouteRow({ label, meta, title }: RouteRowProps) {
  return (
    <div className="live-row">
      <span>{label}</span>
      <div>
        <strong>{title}</strong>
        <p>{meta}</p>
      </div>
    </div>
  )
}

export default LiveNavigator
