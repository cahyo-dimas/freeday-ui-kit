/* The ledger's calendar copy: the Indonesian names of the period picker's and the date pickers' arrows, title
 * buttons and empty field. The wrappers default to English; month and weekday names already follow lang="id".
 * Spread onto FdyMonthpicker and FdyDatepicker (Vue v-bind, React props): both stacks name these props alike. */

/** The text props FdyMonthpicker takes. */
export interface MonthpickerText {
  placeholder: string;
  prevYearLabel: string;
  nextYearLabel: string;
  chooseYearLabel: string;
  prevYearsLabel: string;
  nextYearsLabel: string;
}

/** The text props FdyDatepicker takes: the month picker's, plus the day grid's. */
export interface DatepickerText extends MonthpickerText {
  prevMonthLabel: string;
  nextMonthLabel: string;
  chooseMonthLabel: string;
}

const YEARS: Omit<MonthpickerText, 'placeholder'> = {
  prevYearLabel: 'Tahun sebelumnya',
  nextYearLabel: 'Tahun berikutnya',
  chooseYearLabel: 'Pilih tahun',
  prevYearsLabel: 'Rentang tahun sebelumnya',
  nextYearsLabel: 'Rentang tahun berikutnya',
};

export const MONTHPICKER_TEXT: MonthpickerText = { ...YEARS, placeholder: 'Pilih bulan' };

export const DATEPICKER_TEXT: DatepickerText = {
  ...YEARS,
  placeholder: 'Pilih tanggal',
  prevMonthLabel: 'Bulan sebelumnya',
  nextMonthLabel: 'Bulan berikutnya',
  chooseMonthLabel: 'Pilih bulan',
};
