import React, { useState, useEffect } from 'react';
import { SKILL_CATEGORIES } from '../constants/skillCategories';
import skillService from '../services/skillService';

export default function SkillCategoryFilter({
  selectedCategory = 'All',
  onSelectCategory,
  categories = null,
  showAll = true,
  fetchFromApi = true,
  className = '',
  color = 'peach',
}) {
  const [categoryList, setCategoryList] = useState(() => categories || SKILL_CATEGORIES);

  useEffect(() => {
    if (categories) {
      setCategoryList(categories);
      return;
    }

    if (fetchFromApi) {
      skillService
        .getCategories()
        .then((serverCats) => {
          if (Array.isArray(serverCats) && serverCats.length > 0) {
            const merged = Array.from(new Set([...SKILL_CATEGORIES, ...serverCats]));
            setCategoryList(merged);
          }
        })
        .catch((err) => {
          console.warn('Could not fetch categories from server, using defaults:', err);
        });
    }
  }, [categories, fetchFromApi]);

  const activeColorClasses = {
    peach: 'bg-peach-500 text-white border-peach-600 shadow-sm font-semibold',
    emerald: 'bg-emerald-600 text-white border-emerald-700 shadow-sm font-semibold',
    blue: 'bg-blue-600 text-white border-blue-700 shadow-sm font-semibold',
  }[color] || 'bg-peach-500 text-white border-peach-600 shadow-sm font-semibold';

  const allItems = showAll ? ['All', ...categoryList] : categoryList;

  return (
    <div className={`w-full ${className}`}>
      <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-0.5 no-scrollbar scroll-smooth">
        {allItems.map((cat) => {
          const isSelected = selectedCategory === cat || (cat === 'All' && !selectedCategory);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory && onSelectCategory(cat === 'All' ? '' : cat)}
              className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-xl font-medium transition-all duration-150 border ${
                isSelected
                  ? activeColorClasses
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-peach-50 hover:text-peach-700 hover:border-peach-300 shadow-sm'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>
    </div>
  );
}
