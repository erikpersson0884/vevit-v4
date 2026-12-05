import React from 'react';
import Filter from '../Filter';
import { useVevContext } from '../../../contexts/vevContext';


const TimeFilter: React.FC = () => {
    const { setFilters, filters } = useVevContext();

    const options: IFilterLabelOption<"all" | "future" | "past">[] = [
        { label: 'Alla vev', value: "all" },
        { label: 'Kommande', value: 'future' },
        { label: 'Tidigare', value: 'past' },
    ];

    const handleFilterChange = (selectedValue: "all" | "future" | "past") => {
        setFilters(prev => ({
            ...prev,
            timeFilter: selectedValue,
        }));
    };

    return (
        <Filter options={options} onFilterChange={handleFilterChange} activeOption={filters.timeFilter} />
    );
};

export default TimeFilter;