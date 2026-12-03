import { createContext, useContext, useEffect } from 'react';

interface ReaderSession {
  /** True while the quick settings sheet covers the reader. Anything that plays by itself holds still. */
  held: boolean;
  /** The card the reader is on, so a new mode opens at the same place. */
  report: (card: number) => void;
}

export const ReaderSessionContext = createContext<ReaderSession>({ held: false, report: () => {} });

export const useReaderSession = (): ReaderSession => useContext(ReaderSessionContext);

export const useHeld = (): boolean => useContext(ReaderSessionContext).held;

export function useReportCard(card: number): void {
  const { report } = useContext(ReaderSessionContext);
  useEffect(() => report(card), [card, report]);
}
