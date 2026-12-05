import './Filter.css';

interface FilterProps<T extends string> {
    options: IFilterLabelOption<T>[];
    onFilterChange: (selectedValue: T) => void;
    activeOption: T;
}

const Filter = <T extends string>({ options, onFilterChange, activeOption }: FilterProps<T>) => {
    return (
        <ul className="filter no-ul-formatting">
            {options.map((option) => (
                <li key={option.value}>
                    <button type="button"
                        className={`filter-option ${option.value === activeOption ? "active" : ""}`}
                        aria-pressed={option.value === activeOption}
                        onClick={() => onFilterChange(option.value)}>
                        {option.label}
                    </button>
                </li>
            ))}
        </ul>
    );
};

export default Filter;
