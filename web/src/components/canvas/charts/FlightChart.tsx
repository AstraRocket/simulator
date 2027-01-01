import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../state/useSettings';
import { FillArea } from '../../common/FillArea';
import { FlightCsvDialog } from '../../sim/FlightCsvDialog';
import { maxFlightTime } from './flightChartAxis';
import type { ChartFlight } from './flightChartTraces';
import { FlightChartStack } from './FlightChartStack';
import { FlightPlot } from './FlightPlot';
import { useChartSeries } from './useChartSeries';

export type { ChartFlight } from './flightChartTraces';

/** The flight's charts: one plot with two Y axes, or a panel for each series. */
export function FlightChart({ flight, flow = false }: { flight: ChartFlight; flow?: boolean }) {
  const { t } = useTranslation();
  const [csvOpen, setCsvOpen] = useState(false);
  const { settings } = useSettings();
  const series = useChartSeries(flight);
  const { branches } = series;
  const { flightTime } = flight.result.summary;
  const maxT = useMemo(() => maxFlightTime(branches, flightTime), [branches, flightTime]);
  const Layout = settings.flightPlot.layout === 'stacked' ? FlightChartStack : FlightPlot;
  return (
    <>
      <FillArea label={t('view.flight')}>
        {(filling) => (
          <Layout
            flight={flight}
            flow={flow && filling.fill === 'none'}
            series={series}
            maxT={maxT}
            onCsv={() => setCsvOpen(true)}
            filling={filling}
          />
        )}
      </FillArea>
      {csvOpen && (
        <FlightCsvDialog
          simId={flight.id}
          result={flight.result}
          simName={flight.name}
          onClose={() => setCsvOpen(false)}
        />
      )}
    </>
  );
}
