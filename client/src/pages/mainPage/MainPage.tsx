import { useEffect, useRef, useState } from 'react';
import './MainPage.css';

import { useVevContext } from '../../contexts/vevContext';
import { useAuthContext } from '../../contexts/authContext';

import VevItem from '../../components/vevItem/VevItem';
import UserFilter from '../../components/Filter/userFilter/UserFilter';
import TimeFilter from '../../components/Filter/timeFilter/TimeFilter';

import CreateVevPopup from '../../components/createVevPopup/CreateVevPopup';
import { useUsersContext } from '../../contexts/usersContext';

const MainPage: React.FC = () => {
    const [ showCreateVevPopup, setShowCreateVevPopup ] = useState(false);
    const { currentUser } = useAuthContext();

    return (
        <div className='main-page'>
            <CreateVevPopup isOpen={showCreateVevPopup} onClose={() => setShowCreateVevPopup(false)} />
                
            <div className="top-bar">
                <div className="filters">
                    <TimeFilter />
                    {currentUser && <UserFilter />}
                </div>
                <BookVevButton openPopup={() => setShowCreateVevPopup(true)} />
            </div>

            <VevList />
        </div>
    );
};


interface BookVevButtonProps {
    openPopup: () => void;
}

const BookVevButton: React.FC<BookVevButtonProps> = ({ openPopup }) => {
    const { currentUser } = useAuthContext();

    if (!currentUser) return null;

    return (
        <button className='create-vev-button' onClick={openPopup}>
            <span aria-hidden="true">+</span> Boka vev
        </button>
    );
};

const VevListHeader = () => {
    const { toggleSort, sortOptions } = useVevContext();
    const columns: { key: sortingKeys; label: string }[] = [
        { key: "challenger", label: "Utmanare" },
        { key: "challenged", label: "Utmanad" },
        { key: "time", label: "Datum" },
    ];
    return (
        <header className='vev-list-header'>
            {columns.map(({ key, label }) => (
                <button key={key} type="button" onClick={() => toggleSort(key)}
                    aria-label={`${label}${sortOptions.key === key ? (sortOptions.order === "asc" ? ", stigande" : ", fallande") : ""}`}>
                    {label} <span aria-hidden="true">{sortOptions.key === key ? (sortOptions.order === "asc" ? "↑" : "↓") : "↕"}</span>
                </button>
            ))}
        </header>
    )
}

const VevList = () => {
    const { filteredVevs, fetchVevs } = useVevContext();
    const { loadingUsers } = useUsersContext();
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const handleScroll = () => {
            const container = containerRef.current;
            if (!container) return;

            if (container.scrollHeight - container.scrollTop - container.clientHeight < 200) {
                fetchVevs(); // load next page when 100px from bottom
            }
        };

        const container = containerRef.current;
        container?.addEventListener('scroll', handleScroll);
        return () => container?.removeEventListener('scroll', handleScroll);
    }, [fetchVevs]);

    if (loadingUsers) return <p>Laddar användare...</p>


    return (  
        <div className='vev-list'>
            <VevListHeader />

            { filteredVevs.length === 0 && <p className='no-vevs-available'>Inga vev att visa</p> }

            <div ref={containerRef} className='vev-list-container'>
                {filteredVevs.map((vev) => (
                    <VevItem key={vev.id} vev={vev} />
                ))} 
            </div>
        </div>
    )
};

export default MainPage;