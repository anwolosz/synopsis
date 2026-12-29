import json
import sys

from bible import evangelists


def main():
    blank_json_file_path = sys.argv[1]
    with open(blank_json_file_path, 'r', encoding='utf-8') as file:
        blank_json = json.load(file)
    for part in blank_json['parts']:
        for section in part['sections']:
            section_id = section['id']
            lengths = {len(section[evangelist]) for evangelist in evangelists}
            assert len(lengths) == 1 and 0 not in lengths, \
                f'Expected equal, positive row counts. section_id={section_id} lengths={lengths}'
            for index, row in enumerate(zip(*(section[g] for g in evangelists)), start=1):
                assert any(row), f'Empty row in section {section_id}, row {index}'
                for gospel, cell in zip(evangelists, row):
                    location = f'section {section_id}, row {index}, {gospel}'
                    assert isinstance(cell, list), f'Expected a list of cards in {location}'
                    for citation in cell:
                        assert isinstance(citation, dict) and isinstance(citation.get('leading'), bool), \
                            f'Invalid card in {location}'
                        if 'secondary' in citation:
                            assert citation['secondary'] is True and not citation['leading'], \
                                f'Invalid secondary parallel in {location}'


if __name__ == '__main__':
    main()
