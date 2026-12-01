import type { ISODate } from "@/lib/dates";
import type { Nation } from "@/lib/levy/types";

/**
 * "What's changing": rule changes HostLedger is tracking.
 * Shown on the deadlines page, filtered to the nations a host has properties in.
 */
export interface RegulationUpdate {
  date: ISODate;
  nations: Nation[];
  title: string;
  body: string;
  url: string;
}

export const REGULATION_UPDATES: RegulationUpdate[] = [
  {
    date: "2027-07-01",
    nations: ["scotland"],
    title: "West Dunbartonshire's 5% levy starts",
    body: "Applies to bookings made from 1 October 2026 for stays from 1 July 2027. Providers keep 1.5%.",
    url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy",
  },
  {
    date: "2027-06-14",
    nations: ["scotland"],
    title: "Stirling's 3% levy starts",
    body: "Applies to advance bookings made from 1 January 2027. Visitors can reclaim nights beyond the seventh from the council.",
    url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy",
  },
  {
    date: "2027-04-06",
    nations: ["scotland", "wales", "england", "northern_ireland"],
    title: "Making Tax Digital reaches income over £30,000",
    body: "Sole traders and landlords with 2025/26 qualifying income over £30,000 must keep digital records and send quarterly updates.",
    url: "https://www.gov.uk/government/news/sole-traders-and-landlords-earning-more-than-30000-urged-to-act-now",
  },
  {
    date: "2027-04-01",
    nations: ["scotland"],
    title: "Aberdeen's 7% levy starts",
    body: "The highest rate in Scotland so far, on every night of the stay. Bookings made since 1 October 2026 are already liable.",
    url: "https://www.aberdeencity.gov.uk/news/visitor-levy-given-go-ahead-to-boost-tourism",
  },
  {
    date: "2027-04-01",
    nations: ["wales"],
    title: "Cardiff's visitor levy starts",
    body: "£1.30 per person per night (75p in hostels and on campsites). Bookings made since 28 September 2026 for stays from 1 April are already liable.",
    url: "https://www.gov.wales/VisitorLevy",
  },
  {
    date: "2027-03-31",
    nations: ["wales"],
    title: "Welsh visitor accommodation register deadline",
    body: "Everyone taking bookings for overnight stays in Wales must register with the Welsh Revenue Authority, whether or not their council charges a levy.",
    url: "https://www.gov.wales/visitor-levy-accommodation-providers-steps",
  },
  {
    date: "2027-03-31",
    nations: ["england"],
    title: "England's short-term let register expected",
    body: "The government has said the national register of short-term and holiday lets will be running by March 2027.",
    url: "https://www.gov.uk/guidance/letting-out-a-self-catering-holiday-home-in-england-rules-and-regulations",
  },
  {
    date: "2027-01-25",
    nations: ["scotland"],
    title: "Glasgow's 5% levy starts",
    body: "Charged on every night of the stay, with no cap. Applies to bookings made from April 2026. Providers keep 1.5%.",
    url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy",
  },
  {
    date: "2026-09-10",
    nations: ["england"],
    title: "Overnight visitor levy confirmed for England",
    body: "The government will legislate to let mayors and strategic authorities introduce a levy, after consulting locally and giving businesses notice.",
    url: "https://www.gov.uk/government/consultations/overnight-visitor-levy-in-england",
  },
  {
    date: "2026-07-24",
    nations: ["scotland"],
    title: "Edinburgh's visitor levy went live",
    body: "5% on the first five nights. Returns are quarterly through visitorlevy.scot.",
    url: "https://www.edinburgh.gov.uk/visitorlevyinformation",
  },
];
